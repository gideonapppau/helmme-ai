package main

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// A file kept without internet may be sent more than once. It must stay one
// save, dated when the person saved it.
func TestOfflineFileIsSavedOnce(t *testing.T) {
	url := os.Getenv("HELMME_TEST_DB")
	if url == "" {
		t.Skip("HELMME_TEST_DB is not set")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	const ticket = "offline-file-test"
	clean := func() { _, _ = pool.Exec(ctx, `DELETE FROM items WHERE client_id=$1`, ticket) }
	clean()
	defer clean()
	mux := http.NewServeMux()
	registerUploadRoutes(mux, pool, t.TempDir())
	post := func(when string) (int, string) {
		var body bytes.Buffer
		form := multipart.NewWriter(&body)
		f, _ := form.CreateFormFile("file", "list.txt")
		_, _ = f.Write([]byte("rice, tomatoes, onions"))
		_ = form.WriteField("client_id", ticket)
		_ = form.WriteField("captured_at", when)
		form.Close()
		r := httptest.NewRequest("POST", "/v1/items/upload", &body)
		r.Header.Set("Content-Type", form.FormDataContentType())
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		var out struct{ ID string }
		_ = json.Unmarshal(w.Body.Bytes(), &out)
		return w.Code, out.ID
	}
	if code, _ := post("yesterday"); code != 400 {
		t.Fatalf("a made-up date was taken: %d", code)
	}
	_, first := post("2026-03-12T09:00:00.000Z")
	_, second := post("2026-03-12T09:00:00.000Z")
	if first == "" || first != second {
		t.Fatalf("sent twice became two saves: %q %q", first, second)
	}
	var day string
	if err := pool.QueryRow(ctx, `SELECT to_char(captured_at AT TIME ZONE 'UTC','YYYY-MM-DD') FROM items WHERE id=$1`, first).Scan(&day); err != nil || day != "2026-03-12" {
		t.Fatalf("dated %q, %v", day, err)
	}
}
