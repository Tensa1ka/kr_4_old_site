package pricing

import "testing"

func TestBetween(t *testing.T) {
	for _, test := range []struct {
		price, oldPrice int64
		want            Discount
	}{
		{7190, 8990, Discount{Percent: 20, Amount: 1800}},
		{1990, 2790, Discount{Percent: 29, Amount: 800}},
		{199, 200, Discount{Percent: 1, Amount: 1}},
		{999, 1000, Discount{Percent: 0, Amount: 1}},
		{100, 100, Discount{}},
		{100, 0, Discount{}},
		{110, 100, Discount{}},
	} {
		if result := Between(test.price, test.oldPrice); result != test.want {
			t.Errorf("Between(%d, %d) = %+v, want %+v", test.price, test.oldPrice, result, test.want)
		}
	}
}
