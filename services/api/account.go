// What an account can do with everything filed under it.
// Better Auth (web app) owns names, passwords and sessions. This file only
// handles the saves:
//
//	GET    /v1/account/local  → how many saves on this computer have no owner yet
//	POST   /v1/account/bring  → file those saves under the signed-in person
//	DELETE /v1/account        → delete everything the signed-in person saved
//
// ACCOUNTS_REQUIRED=1 is for a copy that many people use. It refuses every
// request without a session, and nobody can claim the ownerless saves.
package main

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func accountsRequired() bool {
	v := strings.ToLower(strings.TrimSpace(os.Getenv("ACCOUNTS_REQUIRED")))
	return v == "1" || v == "true" || v == "yes"
}

// ownedTables lists every table with a user_id. Tables without one hang off
// items, topics or entities and go wherever those go.
var ownedTables = []string{
	"items", "topics", "entities", "projects", "sources", "queries", "imports",
	"synthesis_runs", "user_corrections", "item_events", "ignored_pairs",
	"search_events", "delete_log", "user_settings",
}

// bringLocal moves the ownerless saves to user, all or nothing. Where both
// sides have the same topic, name, project or source, the person's own stays
// and the saves point at it.
func bringLocal(ctx context.Context, pool *pgxpool.Pool, user string) (int, error) {
	tx, err := pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)
	var n int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM items WHERE user_id='local' AND status='active' AND sync_state<>'deleted'`).Scan(&n); err != nil {
		return 0, err
	}
	for _, q := range []string{
		`UPDATE item_topics it SET topic_id=mine.id FROM topics l JOIN topics mine ON mine.name=l.name AND mine.user_id=$1
		  WHERE l.user_id='local' AND it.topic_id=l.id`,
		`DELETE FROM topics l USING topics mine WHERE l.user_id='local' AND mine.user_id=$1 AND mine.name=l.name`,
		`UPDATE item_entities ie SET entity_id=mine.id FROM entities l JOIN entities mine
		  ON mine.type=l.type AND mine.canonical_name=l.canonical_name AND mine.user_id=$1
		  WHERE l.user_id='local' AND ie.entity_id=l.id`,
		`DELETE FROM entities l USING entities mine WHERE l.user_id='local' AND mine.user_id=$1
		  AND mine.type=l.type AND mine.canonical_name=l.canonical_name`,
		`DELETE FROM projects l USING projects mine WHERE l.user_id='local' AND mine.user_id=$1 AND mine.name=l.name`,
		`UPDATE items i SET source_id=mine.id FROM sources l JOIN sources mine ON mine.kind=l.kind AND mine.user_id=$1
		  WHERE l.user_id='local' AND i.source_id=l.id`,
		`DELETE FROM sources l USING sources mine WHERE l.user_id='local' AND mine.user_id=$1 AND mine.kind=l.kind`,
		`DELETE FROM user_settings l USING user_settings mine WHERE l.user_id='local' AND mine.user_id=$1`,
		`UPDATE items l SET client_id='' FROM items mine WHERE l.user_id='local' AND mine.user_id=$1
		  AND l.client_id<>'' AND mine.client_id=l.client_id`,
	} {
		if _, err := tx.Exec(ctx, q, user); err != nil {
			return 0, err
		}
	}
	for _, t := range ownedTables {
		if _, err := tx.Exec(ctx, `UPDATE `+t+` SET user_id=$1 WHERE user_id='local'`, user); err != nil {
			return 0, err
		}
	}
	return n, tx.Commit(ctx)
}

// wipeAccount deletes everything filed under user, then the stored files that
// nobody else's saves still use.
func wipeAccount(ctx context.Context, pool *pgxpool.Pool, user, uploadDir string) error {
	var refs []string
	rows, err := pool.Query(ctx, `
	  SELECT a.storage_ref FROM item_assets a JOIN items i ON i.id=a.item_id WHERE i.user_id=$1
	  UNION SELECT substr(raw_ref,8) FROM items WHERE user_id=$1 AND raw_ref LIKE 'upload/%'`, user)
	if err != nil {
		return err
	}
	refs, err = pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return err
	}
	var x string
	if pool.QueryRow(ctx, `SELECT id FROM sources WHERE user_id=$1 AND kind='x'`, user).Scan(&x) == nil {
		revokeXToken(ctx, pool, user, x)
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	// The log of AI decisions keeps what was asked and has no owner column.
	if _, err := tx.Exec(ctx, `DELETE FROM decision_events WHERE item_id IN (SELECT id FROM items WHERE user_id=$1)`, user); err != nil {
		return err
	}
	for _, t := range ownedTables {
		if _, err := tx.Exec(ctx, `DELETE FROM `+t+` WHERE user_id=$1`, user); err != nil {
			return err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	for _, ref := range refs {
		var used bool
		if err := pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM item_assets WHERE storage_ref=$1)
		  OR EXISTS(SELECT 1 FROM items WHERE raw_ref='upload/'||$1)`, ref).Scan(&used); err != nil || used {
			continue
		}
		if p, ok := safeJoin(uploadDir, ref); ok {
			_ = os.Remove(filepath.Clean(p))
		}
	}
	return nil
}

func registerAccountRoutes(mux *http.ServeMux, pool *pgxpool.Pool, uploadDir string) {
	signedIn := func(w http.ResponseWriter, r *http.Request) (string, bool) {
		user := tenantID(r)
		if user == "local" {
			http.Error(w, "sign in first", 401)
			return "", false
		}
		return user, true
	}

	mux.HandleFunc("GET /v1/account/local", func(w http.ResponseWriter, r *http.Request) {
		if _, ok := signedIn(w, r); !ok {
			return
		}
		n := 0
		if !accountsRequired() {
			_ = pool.QueryRow(r.Context(), `SELECT COUNT(*) FROM items
			  WHERE user_id='local' AND status='active' AND sync_state<>'deleted'`).Scan(&n)
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"count": n})
	})

	mux.HandleFunc("POST /v1/account/bring", func(w http.ResponseWriter, r *http.Request) {
		user, ok := signedIn(w, r)
		if !ok {
			return
		}
		if accountsRequired() {
			http.Error(w, "not found", 404)
			return
		}
		n, err := bringLocal(r.Context(), pool, user)
		if err != nil {
			log.Printf("bring local failed err=%T", err)
			http.Error(w, "internal error", 500)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"moved": n})
	})

	mux.HandleFunc("DELETE /v1/account", func(w http.ResponseWriter, r *http.Request) {
		user, ok := signedIn(w, r)
		if !ok {
			return
		}
		if err := wipeAccount(r.Context(), pool, user, uploadDir); err != nil {
			log.Printf("wipe account failed err=%T", err)
			http.Error(w, "internal error", 500)
			return
		}
		w.WriteHeader(204)
	})
}
