package com.arogya.controller;

import com.arogya.model.HealthRecord;
import com.arogya.model.Medication;
import com.arogya.model.SleepLog;
import com.arogya.repository.HealthRecordRepository;
import com.arogya.repository.MedicationRepository;
import com.arogya.repository.SleepLogRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class RecordController {

    private final HealthRecordRepository recordRepo;
    private final SleepLogRepository sleepRepo;
    private final MedicationRepository medRepo;

    public RecordController(
            HealthRecordRepository recordRepo,
            SleepLogRepository sleepRepo,
            MedicationRepository medRepo) {
        this.recordRepo = recordRepo;
        this.sleepRepo = sleepRepo;
        this.medRepo = medRepo;
    }

    // Health Records
    @GetMapping("/records/{userId}")
    public List<HealthRecord> getRecords(@PathVariable Long userId) {
        return recordRepo.findByUserIdOrderByRecordDateDesc(userId);
    }

    @PostMapping("/records")
    public HealthRecord saveRecord(@RequestBody HealthRecord record) {
        return recordRepo.save(record);
    }

    @DeleteMapping("/records/{id}")
    public void deleteRecord(@PathVariable Long id) {
        recordRepo.deleteById(id);
    }

    // Sleep Logs
    @GetMapping("/sleep/{userId}")
    public List<SleepLog> getSleepLogs(@PathVariable Long userId) {
        return sleepRepo.findByUserIdOrderByStartTimeDesc(userId);
    }

    @PostMapping("/sleep")
    public SleepLog saveSleepLog(@RequestBody SleepLog log) {
        return sleepRepo.save(log);
    }

    // Medications
    @GetMapping("/medications/{userId}")
    public List<Medication> getMedications(@PathVariable Long userId) {
        return medRepo.findByUserIdAndIsActiveTrue(userId);
    }

    @PostMapping("/medications")
    public Medication saveMedication(@RequestBody Medication med) {
        return medRepo.save(med);
    }
}