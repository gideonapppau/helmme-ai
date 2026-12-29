package around

import (
	"encoding/json"
	"os"
	"sort"
	"testing"
	"time"
)

type cases struct {
	Ask []struct {
		Q string `json:"q"`
		Ask
	} `json:"ask"`
	Ordinary []string `json:"ordinary"`
	Saves    []struct {
		ID    string `json:"id"`
		Title string `json:"title"`
		At    string `json:"at"`
	} `json:"saves"`
	Rank []struct {
		How    string             `json:"how"`
		Wanted map[string]float64 `json:"wanted"`
		Marks  []string           `json:"marks"`
		First  string             `json:"first"`
		Why    string             `json:"why"`
		Mark   string             `json:"mark"`
		Count  int                `json:"count"`
	} `json:"rank"`
}

func load(t *testing.T) (cases, map[string]Save) {
	t.Helper()
	raw, err := os.ReadFile("testdata/cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var c cases
	if err := json.Unmarshal(raw, &c); err != nil {
		t.Fatal(err)
	}
	saves := map[string]Save{}
	for _, s := range c.Saves {
		at, err := time.Parse("2006-01-02", s.At)
		if err != nil {
			t.Fatal(err)
		}
		saves[s.ID] = Save{ID: s.ID, Title: s.Title, At: at, Score: 1}
	}
	return c, saves
}

func TestParse(t *testing.T) {
	c, _ := load(t)
	for _, x := range c.Ask {
		if got, ok := Parse(x.Q); !ok || got != x.Ask {
			t.Errorf("%q: got %+v %v, want %+v", x.Q, got, ok, x.Ask)
		}
	}
	for _, q := range c.Ordinary {
		if got, ok := Parse(q); ok {
			t.Errorf("%q is an ordinary search, got %+v", q, got)
		}
	}
}

func TestRank(t *testing.T) {
	c, saves := load(t)
	for i, x := range c.Rank {
		var wanted, marks []Save
		for id, score := range x.Wanted {
			s := saves[id]
			s.Score = score
			wanted = append(wanted, s)
		}
		sort.Slice(wanted, func(a, b int) bool { return wanted[a].Score > wanted[b].Score })
		for _, id := range x.Marks {
			marks = append(marks, saves[id])
		}
		got := Rank(x.How, wanted, marks)
		if len(got) != x.Count {
			t.Fatalf("case %d: a save was hidden: %d of %d", i, len(got), x.Count)
		}
		if got[0].ID != x.First || got[0].Why != x.Why || got[0].MarkID != x.Mark {
			t.Errorf("case %d: got %s %q %q", i, got[0].ID, got[0].Why, got[0].MarkID)
		}
	}
}
