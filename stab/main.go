package main

import (
	"encoding/json"
	"log"
	"net/http"
)

type Response struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

func main() {
	// Go 1.22以降のパスパラメータ構文 {id} を使用
	http.HandleFunc("/api/{id}", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")

		res := Response{
			ID:     id,
			Status: "OK",
		}

		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(res); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
		}
	})

	log.Println("Server starting on :8080...")
	if err := http.ListenAndServe(":8080", nil); err != nil {
		log.Fatal(err)
	}
}
