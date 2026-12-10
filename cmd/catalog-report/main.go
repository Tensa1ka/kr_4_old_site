package main

import (
	"encoding/json"
	"fmt"
	"os"
	"sort"

	"github.com/Tensa1ka/kr_4_old_site/internal/pricing"
)

type product struct {
	ID       string `json:"id"`
	OldPrice int64  `json:"oldPrice"`
	Name     string `json:"name"`
	SKU      string `json:"sku"`
	Type     string `json:"type"`
	Price    int64  `json:"price"`
	InStock  bool   `json:"inStock"`
}

type catalog struct {
	Products []product         `json:"products"`
	Types    map[string]string `json:"types"`
}

type stockCount struct {
	available int
	total     int
}

func main() {
	var data catalog
	if err := json.NewDecoder(os.Stdin).Decode(&data); err != nil {
		fmt.Fprintf(os.Stderr, "Не удалось прочитать каталог: %v\n", err)
		os.Exit(1)
	}
	if data.Products == nil {
		fmt.Fprintln(os.Stderr, "В каталоге отсутствует список товаров.")
		os.Exit(1)
	}

	if len(os.Args) == 2 && os.Args[1] == "--prices" {
		discounts := make(map[string]pricing.Discount)
		for _, item := range data.Products {
			if discount := pricing.Between(item.Price, item.OldPrice); discount.Amount > 0 {
				discounts[item.ID] = discount
			}
		}
		if err := json.NewEncoder(os.Stdout).Encode(discounts); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}

	counts := make(map[string]stockCount)
	var unavailable []product
	var available int
	var minPrice, maxPrice int64

	for _, item := range data.Products {
		category := data.Types[item.Type]
		if category == "" {
			category = item.Type
		}
		count := counts[category]
		count.total++

		if item.InStock {
			count.available++
			if available == 0 || item.Price < minPrice {
				minPrice = item.Price
			}
			if available == 0 || item.Price > maxPrice {
				maxPrice = item.Price
			}
			available++
		} else {
			unavailable = append(unavailable, item)
		}
		counts[category] = count
	}

	fmt.Println("Circuit Lane — сводка по каталогу")
	fmt.Printf("Всего товаров: %d | В наличии: %d | Нет в наличии: %d\n", len(data.Products), available, len(unavailable))
	if available > 0 {
		fmt.Printf("Цены товаров в наличии: %d–%d ₽\n", minPrice, maxPrice)
	}

	categories := make([]string, 0, len(counts))
	for category := range counts {
		categories = append(categories, category)
	}
	sort.Strings(categories)
	for _, category := range categories {
		count := counts[category]
		fmt.Printf("  %s — %d из %d в наличии\n", category, count.available, count.total)
	}

	if len(unavailable) > 0 {
		fmt.Println("Нет в наличии:")
		for _, item := range unavailable {
			fmt.Printf("  %s (%s)\n", item.Name, item.SKU)
		}
	}
}
