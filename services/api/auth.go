// Accounts via Better Auth (§5, Phase 11).
// Plain words: Better Auth (in the web app) owns signing up, passwords,
// and sessions. This file only asks one question per request: "whose
// archive?" A valid Better Auth session token files the request under that
// user. No token: the local vault, exactly like before accounts existed.
// A wrong or dead token is refused (401), never mistaken for someone else.
package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

type ctxKey string

const userKey ctxKey = "uid"

// tenantID answers "whose archive is this request touching". A request with
// no token touches the local vault, exactly like every version before
// accounts existed.
func tenantID(r *http.Request) string {
	if uid, ok := r.Context().Value(userKey).(string); ok && uid != "" {
		return uid
	}
	return "local"
}

// withUser files each request under its owner by checking the token against
// Better Auth's session table (same database, written by the web app).
// Tokens are matched raw or hashed, whichever the table holds, and must be
// unexpired. Lookup failure never breaks the answer path, it only refuses
// this request.
func withUser(next http.Handler, pool *pgxpool.Pool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := r.Header.Get("Authorization")
		tok := ""
		if strings.HasPrefix(h, "Bearer ") {
			tok = strings.TrimSpace(strings.TrimPrefix(h, "Bearer "))
		}
		if tok == "" {
			// On a copy that many people use, nobody shares the local vault.
			if accountsRequired() && r.URL.Path != "/healthz" {
				http.Error(w, "sign in first", 401)
				return
			}
			next.ServeHTTP(w, r)
			return
		}
		sum := sha256.Sum256([]byte(tok))
		var uid string
		if err := pool.QueryRow(r.Context(), `
		  SELECT "userId" FROM session
		  WHERE (token=$1 OR token=$2) AND "expiresAt" > now() LIMIT 1`,
			tok, hex.EncodeToString(sum[:])).Scan(&uid); err != nil || uid == "" {
			http.Error(w, "unknown or ended session", 401)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userKey, uid)))
	})
}
