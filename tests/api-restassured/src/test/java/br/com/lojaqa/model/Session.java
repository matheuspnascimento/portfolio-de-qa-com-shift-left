package br.com.lojaqa.model;

public record Session(String token, User user) {
    public record User(String id, String name, String email, String role) {
    }
}
