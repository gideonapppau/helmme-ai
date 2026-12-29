package main

import (
	"context"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Runs the whole search against a real, empty database with every migration applied.
// Set HELMME_TEST_DB to its address. Never point it at a database with somebody's saves in it.
func TestAroundSearchInPostgres(t *testing.T) {
	dsn := os.Getenv("HELMME_TEST_DB")
	if dsn == "" {
		t.Skip("HELMME_TEST_DB is not set")
	}
	t.Setenv("EMBEDDING_API_KEY", "")
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	var user string
	if err := pool.QueryRow(ctx, `SELECT gen_random_uuid()::text`).Scan(&user); err != nil {
		t.Fatal(err)
	}
	for _, s := range [][3]string{
		{"Visa form", "Visa application form for travel", "2026-03-02"},
		{"Cheap flat in Adenta", "One bedroom flat with a small kitchen", "2026-03-08"},
		{"Two-bedroom flat in Madina", "A flat close to the market", "2026-03-10"},
		{"Jollof that does not burn", "Lower the heat once the rice goes in. Recipe for four.", "2026-03-12"},
		{"Yellow chair", "A chair for the sitting room", "2026-03-30"},
		{"Party rice for fifty people", "Rice recipe, rice pots and rice timings for a big crowd", "2026-08-20"},
	} {
		var id string
		if err := pool.QueryRow(ctx, `INSERT INTO items (user_id, title, source_type, raw_ref, captured_at, content_hash, original)
		  VALUES ($1,$2,'text',$2,$3::timestamptz,$2,'{}') RETURNING id`, user, s[0], s[2]).Scan(&id); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(ctx, `INSERT INTO item_contents (item_id, extracted_text, search_tsv)
		  VALUES ($1,$2,to_tsvector('english',$3))`, id, s[1], searchNorm(s[0]+" "+s[1])); err != nil {
			t.Fatal(err)
		}
	}
	const opts = "StartSel=<b>,StopSel=</b>"
	first := func(q string) Hit {
		t.Helper()
		hits, _, _, err := runSearch(ctx, pool, user, q, 10, opts)
		if err != nil || len(hits) == 0 {
			t.Fatalf("%q: %d hits, err %v", q, len(hits), err)
		}
		t.Logf("%q: %s | %s", q, hits[0].Title, hits[0].Why)
		return hits[0]
	}
	if h := first("rice recipe"); h.Title != "Party rice for fifty people" || h.Why != "" {
		t.Errorf("the ordinary search changed: %+v", h)
	}
	if h := first("that rice recipe from when I was looking for a flat"); h.Title != "Jollof that does not burn" || h.Why != "You saved it two days after “Two-bedroom flat in Madina”." || h.WhyID == "" {
		t.Errorf("got %q %q", h.Title, h.Why)
	}
	if h := first("the chair I saved after we looked at a flat"); h.Title != "Yellow chair" {
		t.Errorf("got %q", h.Title)
	}
	if h := first("what was I saving when I was looking for a flat"); h.Title == "Party rice for fifty people" || h.Why == "" {
		t.Errorf("got %q", h.Title)
	}
	// A kind with no words lists that kind, newest first, and only this person's.
	if h := first("source:text"); h.Title != "Party rice for fifty people" {
		t.Errorf("got %q", h.Title)
	}
	if hits, _, _, err := runSearch(ctx, pool, user, "source:image", 10, opts); err != nil || len(hits) != 0 {
		t.Errorf("photos: %d, err %v", len(hits), err)
	}
	// Nothing about a wedding was saved, so the ordinary search answers instead.
	if h := first("rice recipe from when I was planning the wedding"); h.Why != "" {
		t.Errorf("made up a reason: %q", h.Why)
	}
}
