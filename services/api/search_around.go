// "that rice recipe from when I was looking for a flat": find a save by what
// else was going on. The rules live in the around package. This file only
// gets the two lists from the database.
package main

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"helmme-ai/api/around"
)

const aroundPool = 80 // look at more than the page shows, because time changes the order

// wordHits finds saves by their words: all of them first, any of them if that finds nothing.
func wordHits(ctx context.Context, pool *pgxpool.Pool, user, text, headlineOpts string, ids []string) ([]Hit, error) {
	normed := searchNorm(text)
	hits, err := queryFTS(ctx, pool, user, normed, aroundPool, headlineOpts, "plainto_tsquery('english',$1)", ids)
	if err != nil || len(hits) > 0 {
		return hits, err
	}
	ors := orQuery(normed)
	if ors == "" {
		return nil, nil
	}
	return queryFTS(ctx, pool, user, ors, aroundPool, headlineOpts, "to_tsquery('english',$1)", ids)
}

func asSaves(hits []Hit) []around.Save {
	out := make([]around.Save, len(hits))
	for i, h := range hits {
		out[i] = around.Save{ID: h.ID, Title: h.Title, At: h.CapturedAt, Score: h.Rank}
	}
	return out
}

// aroundSearch answers a question that has a landmark in it. found is false when nothing
// matches the landmark or the thing, and then the ordinary search runs.
func aroundSearch(ctx context.Context, pool *pgxpool.Pool, user string, ask around.Ask, scope searchScope, limit int, headlineOpts string) ([]Hit, bool, error) {
	// The landmark can be any save, so filters such as in:notes don't apply to it.
	marks, err := wordHits(ctx, pool, user, ask.Landmark, headlineOpts, nil)
	if err != nil || len(marks) == 0 {
		return nil, false, err
	}
	var wanted []Hit
	if ask.Want == "" {
		wanted, err = savedNear(ctx, pool, user, marks, headlineOpts)
	} else {
		viewText := ""
		if scope.View != "" {
			_ = pool.QueryRow(ctx, `SELECT query_text FROM queries
			  WHERE user_id=$1 AND LOWER(name)=LOWER($2)
			  ORDER BY created_at DESC LIMIT 1`, user, scope.View).Scan(&viewText)
		}
		ids := scopeIDs(ctx, pool, user, scope, viewText)
		wanted, err = wordHits(ctx, pool, user, ask.Want, headlineOpts, ids)
		if err == nil {
			if vec, verr := embedQuery(ask.Want); verr == nil && vec != nil {
				if byMeaning, verr := vectorSearch(ctx, pool, user, vec, aroundPool, headlineOpts, ask.Want, ids); verr == nil {
					wanted = fuseRRF(aroundPool, wanted, byMeaning)
				}
			}
		}
	}
	if err != nil || len(wanted) == 0 {
		return nil, false, err
	}
	byID := make(map[string]Hit, len(wanted))
	for _, h := range wanted {
		byID[h.ID] = h
	}
	out := []Hit{}
	for _, f := range around.Rank(ask.How, asSaves(wanted), asSaves(marks)) {
		h := byID[f.ID]
		h.Rank, h.Why, h.WhyID = f.Score, f.Why, f.MarkID
		if out = append(out, h); len(out) >= limit {
			break
		}
	}
	return out, true, nil
}

// savedNear lists everything kept within three weeks of any of the landmark's saves,
// for questions with no thing in them: "what was I saving when I was moving?"
func savedNear(ctx context.Context, pool *pgxpool.Pool, user string, marks []Hit, headlineOpts string) ([]Hit, error) {
	ids := make([]string, len(marks))
	for i, m := range marks {
		ids[i] = m.ID
	}
	rows, err := pool.Query(ctx, `
	  SELECT i.id, COALESCE(i.title,''), i.source_type, COALESCE(i.domain,''), i.captured_at,
	         i.raw_ref, LEFT(COALESCE(c.extracted_text,''), 200) AS headline,
	         COALESCE((SELECT json_agg(t.name ORDER BY it.confidence DESC)
	           FROM item_topics it JOIN topics t ON t.id = it.topic_id
	           WHERE it.item_id = i.id AND NOT t.hidden), '[]') AS topics,
	         1.0::float8 AS rank
	  FROM items i JOIN item_contents c ON c.item_id=i.id
	  WHERE i.user_id=$1 AND i.status='active' AND NOT i.id = ANY($2::uuid[])
	    AND EXISTS (SELECT 1 FROM items m WHERE m.id = ANY($2::uuid[]) AND m.user_id=$1
	      AND i.captured_at BETWEEN m.captured_at - interval '21 days' AND m.captured_at + interval '21 days')
	  ORDER BY i.captured_at DESC LIMIT $3`, user, ids, aroundPool)
	if err != nil {
		return nil, err
	}
	return scanHits(rows)
}
