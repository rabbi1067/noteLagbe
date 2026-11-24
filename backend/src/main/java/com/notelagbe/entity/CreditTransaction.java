package com.notelagbe.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "credit_transactions", indexes = {
    @Index(name = "idx_credit_user_id", columnList = "user_id"),
    @Index(name = "idx_credit_expires_at", columnList = "expires_at"),
    @Index(name = "idx_credit_user_exp_rem", columnList = "user_id, expires_at, remainingAmount")
})
public class CreditTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private int amount; // positive for earn (+10), negative for spend (-10)

    @Column(nullable = false)
    private int remainingAmount = 0; // Tracks unspent credits for FIFO expiry

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private CreditTransactionType type;

    @Column(columnDefinition = "TEXT")
    private String description;

    private Long referenceId; // e.g. contributionId or courseId

    @Column(name = "expires_at")
    private LocalDateTime expiresAt; // e.g. 6 months from creation for earned credits

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public CreditTransaction() {}

    public CreditTransaction(User user, int amount, int remainingAmount, CreditTransactionType type, String description, Long referenceId, LocalDateTime expiresAt) {
        this.user = user;
        this.amount = amount;
        this.remainingAmount = remainingAmount;
        this.type = type;
        this.description = description;
        this.referenceId = referenceId;
        this.expiresAt = expiresAt;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public int getAmount() { return amount; }
    public void setAmount(int amount) { this.amount = amount; }

    public int getRemainingAmount() { return remainingAmount; }
    public void setRemainingAmount(int remainingAmount) { this.remainingAmount = remainingAmount; }

    public CreditTransactionType getType() { return type; }
    public void setType(CreditTransactionType type) { this.type = type; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Long getReferenceId() { return referenceId; }
    public void setReferenceId(Long referenceId) { this.referenceId = referenceId; }

    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime expiresAt) { this.expiresAt = expiresAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
