package com.taskline.task;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TaskService {
    private final TaskRepository repository;

    public TaskService(TaskRepository repository) {
        this.repository = repository;
    }

    public List<Task> findAll(long ownerId) {
        return repository.findByOwnerIdOrderByIdDesc(ownerId);
    }

    public Task find(long id, long ownerId) {
        return repository.findByIdAndOwnerId(id, ownerId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));
    }

    public Task create(TaskInput input, long ownerId) {
        Task task = new Task();
        task.assignOwner(ownerId);
        task.update(input);
        return repository.save(task);
    }

    @Transactional
    public Task update(long id, TaskInput input, long ownerId) {
        Task task = find(id, ownerId);
        task.update(input);
        return task;
    }

    @Transactional
    public void delete(long id, long ownerId) {
        repository.delete(find(id, ownerId));
    }
}

