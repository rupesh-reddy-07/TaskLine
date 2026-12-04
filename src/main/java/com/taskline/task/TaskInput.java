package com.taskline.task;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record TaskInput(
    @NotBlank @Size(max = 100) String title,
    @Size(max = 500) String description,
    @NotNull Status status,
    @NotNull Priority priority,
    @Size(max = 160) String nextStep,
    LocalDate dueDate
) {}

