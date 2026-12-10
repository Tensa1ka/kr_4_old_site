package pricing

import "math/bits"

type Discount struct {
	Percent int64 `json:"percent"`
	Amount  int64 `json:"amount"`
}

func Between(price, oldPrice int64) Discount {
	if price < 0 || oldPrice <= price {
		return Discount{}
	}
	amount := oldPrice - price
	high, low := bits.Mul64(uint64(amount), 100)
	low, carry := bits.Add64(low, uint64(oldPrice/2), 0)
	percent, _ := bits.Div64(high+carry, low, uint64(oldPrice))
	return Discount{Percent: int64(percent), Amount: amount}
}
