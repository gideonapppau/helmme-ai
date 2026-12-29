package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Runs against an empty database with every migration applied (HELMME_TEST_DB).
// It moves and deletes saves, so never point it at a database somebody uses.
func TestAccountsInPostgres(t *testing.T) {
	dsn := os.Getenv("HELMME_TEST_DB")
	if dsn == "" {
		t.Skip("HELMME_TEST_DB is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	exec := func(q string, a ...any) {
		t.Helper()
		if _, err := pool.Exec(ctx, q, a...); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	count := func(q string, a ...any) (n int) {
		t.Helper()
		if err := pool.QueryRow(ctx, q, a...).Scan(&n); err != nil {
			t.Fatal(err)
		}
		return
	}
	if count(`SELECT COUNT(*) FROM items WHERE user_id='local'`) > 0 {
		t.Skip("this database has saves in it")
	}

	// A table with a user_id that nobody listed would be left behind.
	rows, _ := pool.Query(ctx, `SELECT table_name FROM information_schema.columns WHERE column_name='user_id' AND table_schema='public'`)
	listed := strings.Join(ownedTables, " ") + " "
	for rows.Next() {
		var n string
		_ = rows.Scan(&n)
		if !strings.Contains(listed, n+" ") {
			t.Errorf("%s has a user_id and isn't in ownedTables", n)
		}
	}

	var ama, kofi string
	_ = pool.QueryRow(ctx, `SELECT 'ama-'||gen_random_uuid(), 'kofi-'||gen_random_uuid()`).Scan(&ama, &kofi)
	for _, u := range []string{ama, kofi} {
		exec(`INSERT INTO "user" (id,name,email) VALUES ($1,$1,$1)`, u)
		exec(`INSERT INTO "session" (id,token,"userId","expiresAt") VALUES ($1,$2,$1,now()+interval '1 hour')`, u, "tok-"+u)
	}
	exec(`INSERT INTO "session" (id,token,"userId","expiresAt") VALUES ($1,$1,$2,now()-interval '1 hour')`, "old-"+ama, ama)

	save := func(user, title, file string) (id string) {
		t.Helper()
		if err := pool.QueryRow(ctx, `INSERT INTO items (user_id,title,source_type,raw_ref,content_hash,original)
		  VALUES ($1,$2,'image',$3,$2,'{}') RETURNING id`, user, title, "upload/"+file).Scan(&id); err != nil {
			t.Fatal(err)
		}
		exec(`INSERT INTO item_assets (item_id,kind,storage_ref,mime,byte_size) VALUES ($1,'image',$2,'image/png',1)`, id, file)
		return
	}
	topic := func(user, name, item string) {
		t.Helper()
		var id string
		if err := pool.QueryRow(ctx, `INSERT INTO topics (user_id,name,confidence,source) VALUES ($1,$2,1,'rule') RETURNING id`, user, name).Scan(&id); err != nil {
			t.Fatal(err)
		}
		exec(`INSERT INTO item_topics (item_id,topic_id,confidence) VALUES ($1,$2,1)`, item, id)
	}
	dir := t.TempDir()
	for _, f := range []string{"mine.png", "shared.png", "loose.png"} {
		_ = os.WriteFile(filepath.Join(dir, f), []byte("x"), 0o600)
	}
	own := save(ama, "own", "mine.png")
	topic(ama, "food", own)
	exec(`INSERT INTO sources (user_id,kind,status) VALUES ($1,'x','connected'),('local','x','connected')`, ama)
	loose := save("local", "loose", "loose.png")
	topic("local", "food", loose)
	exec(`UPDATE items SET source_id=(SELECT id FROM sources WHERE user_id='local') WHERE id=$1`, loose)
	save("local", "shared", "shared.png")
	his := save(kofi, "his", "shared.png")

	mux := http.NewServeMux()
	registerAccountRoutes(mux, pool, dir)
	registerItemRoutes(mux, pool)
	call := func(method, path, tok string) int {
		r := httptest.NewRequest(method, path, nil)
		if tok != "" {
			r.Header.Set("Authorization", "Bearer "+tok)
		}
		w := httptest.NewRecorder()
		withUser(mux, pool).ServeHTTP(w, r)
		return w.Code
	}
	want := func(what string, got, code int) {
		t.Helper()
		if got != code {
			t.Errorf("%s: got %d, want %d", what, got, code)
		}
	}
	want("no session on one person's computer", call("GET", "/v1/items/"+loose, ""), 200)
	want("a wrong session", call("GET", "/v1/items/"+loose, "nope"), 401)
	want("an ended session", call("GET", "/v1/items/"+own, "old-"+ama), 401)
	want("her own save", call("GET", "/v1/items/"+own, "tok-"+ama), 200)
	want("his save, opened by her", call("GET", "/v1/items/"+his, "tok-"+ama), 404)
	want("delete without signing in", call("DELETE", "/v1/account", ""), 401)

	t.Setenv("ACCOUNTS_REQUIRED", "1")
	want("no session where accounts are required", call("GET", "/v1/items/"+loose, ""), 401)
	want("taking ownerless saves there", call("POST", "/v1/account/bring", "tok-"+ama), 404)
	t.Setenv("ACCOUNTS_REQUIRED", "")

	want("bring", call("POST", "/v1/account/bring", "tok-"+ama), 200)
	if n := count(`SELECT COUNT(*) FROM items WHERE user_id=$1`, ama); n != 3 {
		t.Errorf("she has %d saves, want 3", n)
	}
	if n := count(`SELECT COUNT(*) FROM item_topics it JOIN topics t ON t.id=it.topic_id WHERE t.user_id=$1 AND t.name='food'`, ama); n != 2 {
		t.Errorf("%d saves about food, want 2 under one topic", n)
	}
	if n := count(`SELECT COUNT(*) FROM items i JOIN sources s ON s.id=i.source_id WHERE i.id=$1 AND s.user_id=$2`, loose, ama); n != 1 {
		t.Error("the save lost where it came from")
	}

	want("delete", call("DELETE", "/v1/account", "tok-"+ama), 204)
	for _, tb := range ownedTables {
		if n := count(`SELECT COUNT(*) FROM `+tb+` WHERE user_id=$1`, ama); n != 0 {
			t.Errorf("%s still has %d of her rows", tb, n)
		}
	}
	want("his save is still there", call("GET", "/v1/items/"+his, "tok-"+kofi), 200)
	for f, stays := range map[string]bool{"mine.png": false, "loose.png": false, "shared.png": true} {
		if _, err := os.Stat(filepath.Join(dir, f)); (err == nil) != stays {
			t.Errorf("%s: stays=%v, err=%v", f, stays, err)
		}
	}
	exec(`DELETE FROM items WHERE user_id=$1`, kofi)
	exec(`DELETE FROM "user" WHERE id IN ($1,$2)`, ama, kofi)
}
