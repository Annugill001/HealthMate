package com.arogya.repository;

import com.arogya.model.Medication;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedicationRepository extends JpaRepository<Medication, Long> {
    List<Medication> findByUserIdAndIsActiveTrue(Long userId);
}