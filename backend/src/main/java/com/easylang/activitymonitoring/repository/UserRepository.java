package com.easylang.activitymonitoring.repository;

import com.easylang.activitymonitoring.model.User;
import java.util.Optional;
import java.util.List;
import com.easylang.activitymonitoring.model.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface UserRepository extends JpaRepository<User, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select user from User user where user.id = :id")
    Optional<User> findByIdForUpdate(@Param("id") Long id);
    Optional<User> findByEmailIgnoreCase(String email);
    List<User> findByRoleAndActiveTrueOrderByFullNameAsc(Role role);
    List<User> findByRoleInOrderByFullNameAsc(List<Role> roles);
}
