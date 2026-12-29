// Archive-parser tests. Plain words: the ZIP opens, both wrapper shapes
// read, junk drawers skipped, tweet-less entries dropped.
// Pure checks only, no database needed.
package main

import (
	"archive/zip"
	"bytes"
	"testing"
)

func testArchive(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	w := zip.NewWriter(&buf)
	for name, body := range files {
		f, err := w.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := f.Write([]byte(body)); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestParseArchiveBookmarks(t *testing.T) {
	data := testArchive(t, map[string]string{
		"data/bookmark.js": `window.YTD.bookmark.part0 = [
		  {"bookmark": {"full_text": "Pool your connections", "id_str": "111",
		    "created_at": "Mon Sep 01 10:00:00 +0000 2026",
		    "user": {"name": "Ada", "screen_name": "ada"},
		    "entities": {"urls": [{"expanded_url": "https://example.com/pools"}]}}},
		  {"full_text": "Flat shape works", "id_str": "222",
		    "created_at": "Tue Sep 02 10:00:00 +0000 2026",
		    "user": {"name": "Bob", "screen_name": "bob"}},
		  {"bookmark": {"no_text_here": true}}
		]`,
		"data/profile.js": `window.YTD.profile.part0 = [{"profile": {}}]`,
	})
	posts, err := parseArchiveBookmarks(data)
	if err != nil {
		t.Fatalf("archive refused: %v", err)
	}
	if len(posts) != 2 {
		t.Fatalf("got %d posts, want 2", len(posts))
	}
	if posts[0].URL != "https://x.com/ada/status/111" {
		t.Errorf("url=%q", posts[0].URL)
	}
	if !bytes.Contains([]byte(posts[0].Text), []byte("https://example.com/pools")) {
		t.Errorf("expanded link lost: %q", posts[0].Text)
	}
	if posts[1].Handle != "bob" || posts[1].URL != "https://x.com/bob/status/222" {
		t.Errorf("flat shape: %+v", posts[1])
	}
}

func TestParseArchiveNotZip(t *testing.T) {
	if _, err := parseArchiveBookmarks([]byte("hello")); err == nil {
		t.Error("non-zip accepted")
	}
}
