package com.easylang.activitymonitoring.repository;

import com.easylang.activitymonitoring.model.ReviewTransfer;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReviewTransferRepository extends JpaRepository<ReviewTransfer, Long> {
    List<ReviewTransfer> findByReviewIdOrderByIdAsc(Long reviewId);
}
