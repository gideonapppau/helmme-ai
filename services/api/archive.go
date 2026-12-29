// X archive import (§11–§14, free-tier path).
// Plain words: X takes a day to pack your box. When the ZIP lands here, we
// open only the bookmarks drawer and file every post as normal memory.
// Endpoint: POST /v1/sources/x/archive/import (multipart "file").
// Archive shape: data/bookmark*.js holding `window.YTD.bookmark.partN = [...]`.
// Tweets you wrote yourself (tweets.js) stay out: bookmarks are the scope.
package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"path"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

const maxArchiveBytes = 512 << 20 // 512MB: media rides along unread, bookmarks are tiny

// archivePost is one bookmark squeezed into the shape storeXBookmark wants.
type archivePost struct {
	URL      string
	Text     string
	Author   string
	Handle   string
	PostDate string
}

// parseArchiveBookmarks opens the ZIP and reads every bookmarks drawer.
// Unknown drawers are skipped, never fatal: a half-known archive still
// yields its bookmarks.
func parseArchiveBookmarks(data []byte) ([]archivePost, error) {
	r, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, err
	}
	var out []archivePost
	for _, f := range r.File {
		base := path.Base(f.Name)
		if !strings.HasPrefix(base, "bookmark") || !strings.HasSuffix(base, ".js") {
			continue
		}
		rc, err := f.Open()
		if err != nil {
			continue
		}
		raw, err := io.ReadAll(io.LimitReader(rc, 64<<20))
		rc.Close()
		if err != nil {
			continue
		}
		out = append(out, bookmarkEntries(raw)...)
	}
	return out, nil
}

// bookmarkEntries unwraps one `window.YTD.bookmark.partN = [...]` file.
// The wrapper is cut away; only the JSON array is read.
func bookmarkEntries(raw []byte) []archivePost {
	start := bytes.IndexByte(raw, '[')
	end := bytes.LastIndexByte(raw, ']')
	if start < 0 || end <= start {
		return nil
	}
	var entries []map[string]any
	if err := json.Unmarshal(raw[start:end+1], &entries); err != nil {
		return nil
	}
	var out []archivePost
	for _, e := range entries {
		if p, ok := postFromEntry(e); ok {
			out = append(out, p)
		}
	}
	return out
}

// postFromEntry hunts the tweet inside a bookmark wrapper. Archives vary
// (nested "bookmark", flat fields, old and new shapes), so several doors
// are tried and the first tweet-shaped room wins.
func postFromEntry(e map[string]any) (archivePost, bool) {
	cands := []map[string]any{e}
	if inner, ok := e["bookmark"].(map[string]any); ok {
		cands = append([]map[string]any{inner}, cands...)
	}
	if inner, ok := e["tweet"].(map[string]any); ok {
		cands = append(cands, inner)
	}
	for _, c := range cands {
		text, _ := c["full_text"].(string)
		if text == "" {
			text, _ = c["text"].(string)
		}
		id, _ := c["id_str"].(string)
		if text == "" || id == "" {
			continue
		}
		p := archivePost{Text: text}
		p.PostDate, _ = c["created_at"].(string)
		if u, ok := c["user"].(map[string]any); ok {
			p.Author, _ = u["name"].(string)
			p.Handle, _ = u["screen_name"].(string)
		} else {
			p.Author, _ = c["author"].(string)
			p.Handle, _ = c["handle"].(string)
			p.Handle = strings.TrimPrefix(p.Handle, "@")
		}
		if p.Handle != "" {
			p.URL = "https://x.com/" + p.Handle + "/status/" + id
		} else {
			p.URL = "https://x.com/i/status/" + id
		}
		if ent, ok := c["entities"].(map[string]any); ok {
			if urls, ok := ent["urls"].([]any); ok {
				for _, u := range urls {
					if m, ok := u.(map[string]any); ok {
						if ex, _ := m["expanded_url"].(string); ex != "" {
							p.Text += "\n" + ex
						}
					}
				}
			}
		}
		return p, true
	}
	return archivePost{}, false
}

func registerArchiveRoutes(mux *http.ServeMux, pool *pgxpool.Pool) {
	mux.HandleFunc("POST /v1/sources/x/archive/import", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		r.Body = http.MaxBytesReader(w, r.Body, maxArchiveBytes+(1<<20))
		if err := r.ParseMultipartForm(64 << 20); err != nil {
			http.Error(w, "file too big or bad upload", 400)
			return
		}
		f, _, err := r.FormFile("file")
		if err != nil {
			http.Error(w, "missing file field", 400)
			return
		}
		defer f.Close()
		data, err := io.ReadAll(io.LimitReader(f, maxArchiveBytes))
		if err != nil || len(data) == 0 {
			http.Error(w, "empty or unreadable file", 400)
			return
		}
		posts, err := parseArchiveBookmarks(data)
		if err != nil {
			http.Error(w, "not an X archive", 400)
			return
		}
		user := tenantID(r)
		var sourceID string
		if err := pool.QueryRow(ctx, `
		  INSERT INTO sources (user_id, kind, status, external_ref)
		  VALUES ($1,'x','connected','x-archive')
		  ON CONFLICT (user_id, kind) DO UPDATE SET status='connected'
		  RETURNING id`, user).Scan(&sourceID); err != nil {
			log.Printf("archive source failed err=%T", err)
			http.Error(w, "internal error", 500)
			return
		}
		imported, dups, skipped := 0, 0, 0
		for _, p := range posts {
			_, fresh, err := storeXBookmark(ctx, pool, user, sourceID, p.URL, p.Text, p.Author, p.Handle, p.PostDate)
			if err != nil {
				skipped++
				continue
			}
			if fresh {
				imported++
			} else {
				dups++
			}
		}
		_, _ = pool.Exec(ctx,
			`UPDATE sources SET total=total+$1, imported=imported+$2, last_sync_at=now(), status='connected',
			  backfill_status='done', backfill_note=$3 WHERE id=$4`,
			len(posts), imported,
			strconv.Itoa(imported)+" imported of "+strconv.Itoa(len(posts))+" bookmarks from archive", sourceID)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{
			"source_id": sourceID, "total": len(posts),
			"imported": imported, "duplicates": dups, "skipped": skipped,
		})
	})
}
