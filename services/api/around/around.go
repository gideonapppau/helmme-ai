// Package around finds a save by what else was going on.
//
// People forget what a thing was called, but they remember the time around it:
// "that rice recipe from when I was looking for a flat". The words after "when"
// aren't in the recipe. They are a landmark. The user's own other saves show
// when that was, so helmme finds those weeks first and looks for the recipe there.
//
// The rules are in README.md beside this file. The website's demo has the same
// rules in apps/site/src/around.ts, and both must pass testdata/cases.json.
package around

import (
	"fmt"
	"math"
	"regexp"
	"sort"
	"strings"
	"time"
)

// ending is the part of a file name that nobody says out loud: the .png in "Two-bedroom flat.png".
var ending = regexp.MustCompile(`(?i)\.(png|jpe?g|webp|gif|heic|pdf|txt|md)$`)

// Ask is a question split in two: the thing, and what else was going on.
type Ask struct {
	Want     string `json:"want"`     // "rice recipe". Empty means "anything".
	Landmark string `json:"landmark"` // "flat"
	How      string `json:"how"`      // around, before or after
}

// Save is one thing the user kept. Score says how well its words match.
type Save struct {
	ID, Title string
	At        time.Time
	Score     float64
}

// Found is a save with its place in time explained.
type Found struct {
	Save
	Why    string // "You saved it two days after “Two-bedroom flat in Madina”."
	MarkID string // the save that Why points to
}

const (
	day      = 24 * time.Hour
	together = 10 * day // saves on one subject this close together are one stretch of life
	nearby   = 7.0      // days: how fast "around" fades outside the stretch
	oneSided = 14.0     // days: how fast "before" and "after" fade
	floor    = 0.25     // memory can be wrong, so time lifts a save but never hides one
)

// "when", "while", "before" and the rest also start ordinary questions ("when to use
// postgres"), so most of them only count when the user is talking about themselves.
var joins = []struct {
	re  *regexp.Regexp
	how string
}{
	{regexp.MustCompile(`(?i)^(.*?)\b(?:the )?same (?:day|week|month|time) (?:as|that|when)\s+(.+)$`), "around"},
	{regexp.MustCompile(`(?i)^(.*?)\b(?:around|about|at) (?:the|that) time (?:of|that|when)?\s*(.+)$`), "around"},
	{regexp.MustCompile(`(?i)^(.*?)\bthe (?:day|week|month) (?:that |when )?((?:i|we|my|our)\b.+)$`), "around"},
	{regexp.MustCompile(`(?i)^(.*?)\bbefore\s+((?:i|we|my|our)\b.+)$`), "before"},
	{regexp.MustCompile(`(?i)^(.*?)\bafter\s+((?:i|we|my|our)\b.+)$`), "after"},
	{regexp.MustCompile(`(?i)^(.*?)\b(?:when|while|during)\s+((?:i|we|my|our)\b.+)$`), "around"},
	{regexp.MustCompile(`(?i)^(.*?\bsaved.*?)\bbefore\s+(.+)$`), "before"},
	{regexp.MustCompile(`(?i)^(.*?\bsaved.*?)\bafter\s+(.+)$`), "after"},
	{regexp.MustCompile(`(?i)^(.*?\bsaved.*?)\b(?:during|while)\s+(.+)$`), "around"},
}

func set(words string) map[string]bool {
	m := map[string]bool{}
	for _, w := range strings.Fields(words) {
		m[w] = true
	}
	return m
}

var (
	small     = set("a an the this that these those some any i i'm im we my our me us it is was were am are be been did do does had have has of for to from in on at with and or by back just really very so about around")
	wantWords = set("find show get give what what's whats which where thing things stuff something anything one ones everything saved save saving kept keep bookmarked happened happening going else reading")
	markWords = set("looking searching trying planning thinking buying getting going doing working reading learning writing starting started busy into still first last new")
	wordRE    = regexp.MustCompile(`[\p{L}\p{N}][\p{L}\p{N}'’-]*`)
)

func keep(text string, drop map[string]bool) string {
	var out []string
	for _, w := range wordRE.FindAllString(strings.ToLower(strings.ReplaceAll(text, "’", "'")), -1) {
		if !small[w] && !drop[w] {
			out = append(out, w)
		}
	}
	return strings.Join(out, " ")
}

// Parse splits a question. ok is false for ordinary searches, which go on as before.
func Parse(q string) (Ask, bool) {
	q = strings.TrimSpace(strings.ReplaceAll(q, "’", "'"))
	for _, j := range joins {
		m := j.re.FindStringSubmatch(q)
		if m == nil {
			continue
		}
		mark := keep(m[2], markWords)
		if mark == "" { // "when I was planning": the verb is all there is
			mark = keep(m[2], nil)
		}
		if mark == "" {
			continue
		}
		return Ask{Want: keep(m[1], wantWords), Landmark: mark, How: j.how}, true
	}
	return Ask{}, false
}

type stretch struct {
	from, to time.Time
	weight   float64
	marks    []Save
}

// stretches groups the landmark's saves into the weeks when the user was busy with it.
func stretches(marks []Save) []stretch {
	marks = append([]Save(nil), marks...)
	sort.SliceStable(marks, func(a, b int) bool { return marks[a].At.Before(marks[b].At) })
	var out []stretch
	for _, m := range marks {
		if n := len(out); n > 0 && m.At.Sub(out[n-1].to) <= together {
			out[n-1].to, out[n-1].weight, out[n-1].marks = m.At, out[n-1].weight+m.Score, append(out[n-1].marks, m)
			continue
		}
		out = append(out, stretch{m.At, m.At, m.Score, []Save{m}})
	}
	most := 0.0
	for _, s := range out {
		most = math.Max(most, s.weight)
	}
	for i := range out {
		if most > 0 {
			out[i].weight /= most
		}
	}
	return out
}

func days(d time.Duration) float64 { return d.Hours() / 24 }

// closeness is 1 inside the stretch and fades outside it.
func closeness(how string, t time.Time, s stretch) float64 {
	early, late := days(s.from.Sub(t)), days(t.Sub(s.to))
	switch how {
	case "before":
		if early > 0 {
			return math.Exp(-early / oneSided)
		}
		return 0
	case "after":
		if late > 0 {
			return math.Exp(-late / oneSided)
		}
		return 0
	}
	return math.Exp(-math.Max(0, math.Max(early, late)) / nearby)
}

// Rank puts the wanted saves in order, using the landmark's saves to know when.
func Rank(how string, wanted, marks []Save) []Found {
	best := 0.0
	for _, w := range wanted {
		best = math.Max(best, w.Score)
	}
	all := stretches(marks)
	out := make([]Found, 0, len(wanted))
	for _, w := range wanted {
		words := 1.0
		if best > 0 {
			words = 0.5 + 0.5*w.Score/best
		}
		near, when := 0.0, stretch{}
		for _, s := range all {
			if c := closeness(how, w.At, s) * (0.5 + 0.5*s.weight); c > near {
				near, when = c, s
			}
		}
		f := Found{Save: w}
		f.Score = words * (floor + (1-floor)*near)
		if near > 0.15 {
			f.Why, f.MarkID = why(w, when.marks)
		}
		out = append(out, f)
	}
	sort.SliceStable(out, func(a, b int) bool { return out[a].Score > out[b].Score })
	return out
}

var numbers = []string{"", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"}

func why(w Save, marks []Save) (string, string) {
	var mark *Save
	for i := range marks {
		if marks[i].ID == w.ID {
			continue
		}
		if mark == nil || w.At.Sub(marks[i].At).Abs() < w.At.Sub(mark.At).Abs() {
			mark = &marks[i]
		}
	}
	if mark == nil {
		return "", ""
	}
	title := strings.TrimSpace(ending.ReplaceAllString(strings.TrimSpace(mark.Title), ""))
	if title == "" {
		title = "another save"
	} else {
		title = "“" + title + "”"
	}
	gap := int(w.At.UTC().Truncate(day).Sub(mark.At.UTC().Truncate(day)) / day)
	side := "after"
	if gap < 0 {
		gap, side = -gap, "before"
	}
	switch {
	case gap == 0:
		return fmt.Sprintf("You saved it the same day as %s.", title), mark.ID
	case gap == 1:
		return fmt.Sprintf("You saved it the day %s %s.", side, title), mark.ID
	case gap <= 10:
		return fmt.Sprintf("You saved it %s days %s %s.", numbers[gap], side, title), mark.ID
	case gap < 14:
		return fmt.Sprintf("You saved it %d days %s %s.", gap, side, title), mark.ID
	}
	return fmt.Sprintf("You saved it %s weeks %s %s.", numbers[min(gap/7, 10)], side, title), mark.ID
}
