package com.arogya.repository;

import com.arogya.model.SleepLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SleepLogRepository extends JpaRepository<SleepLog, Long> {
    List<SleepLog> findByUserIdOrderByStartTimeDesc(Long userId);
}