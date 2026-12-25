package br.com.lojaqa.model;

public record Product(String id, String name, String category, int priceCents, int stock) {
}
