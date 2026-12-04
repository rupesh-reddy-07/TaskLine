package com.taskline.task;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TaskRepository extends JpaRepository<Task, Long> {
    List<Task> findByOwnerIdOrderByIdDesc(long ownerId);
    Optional<Task> findByIdAndOwnerId(long id, long ownerId);

    @Modifying
    @Query("update Task t set t.ownerId = :ownerId where t.ownerId is null")
    int assignLegacyTasks(long ownerId);
}
