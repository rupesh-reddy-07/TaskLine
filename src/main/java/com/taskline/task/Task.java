package com.taskline.task;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
public class Task {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Priority priority;

    private LocalDate dueDate;
    private Long ownerId;

    @Column(length = 160)
    private String nextStep;

    protected Task() {}

    public void update(TaskInput input) {
        title = input.title().trim();
        description = input.description() == null ? "" : input.description().trim();
        status = input.status();
        priority = input.priority();
        dueDate = input.dueDate();
        nextStep = input.nextStep() == null ? "" : input.nextStep().strip();
    }

    void assignOwner(long id) { ownerId = id; }

    public String getNextStep() { return nextStep; }
    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public Status getStatus() { return status; }
    public Priority getPriority() { return priority; }
    public LocalDate getDueDate() { return dueDate; }
}

