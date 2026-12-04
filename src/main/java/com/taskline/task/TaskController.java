package com.taskline.task;

import static com.taskline.account.AccountController.currentId;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {
    private final TaskService service;

    public TaskController(TaskService service) {
        this.service = service;
    }

    @GetMapping
    public List<Task> list(HttpServletRequest request) {
        return service.findAll(currentId(request));
    }

    @GetMapping("/{id}")
    public Task get(@PathVariable long id, HttpServletRequest request) {
        return service.find(id, currentId(request));
    }

    @PostMapping
    public ResponseEntity<Task> create(@Valid @RequestBody TaskInput input, HttpServletRequest request) {
        Task task = service.create(input, currentId(request));
        return ResponseEntity.created(URI.create("/api/tasks/" + task.getId())).body(task);
    }

    @PutMapping("/{id}")
    public Task update(@PathVariable long id, @Valid @RequestBody TaskInput input, HttpServletRequest request) {
        return service.update(id, input, currentId(request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable long id, HttpServletRequest request) {
        service.delete(id, currentId(request));
        return ResponseEntity.noContent().build();
    }
}

