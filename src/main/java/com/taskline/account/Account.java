package com.taskline.account;

import jakarta.persistence.*;

@Entity
@Table(name = "taskline_account")
public class Account {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(nullable = false, unique = true)
    String email;
    @Column(nullable = false)
    String name;
    @Column(nullable = false)
    String passwordHash;
    @Column(nullable = false)
    int focusMinutes;
}
