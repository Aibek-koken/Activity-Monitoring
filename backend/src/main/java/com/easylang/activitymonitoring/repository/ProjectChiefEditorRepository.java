package com.easylang.activitymonitoring.repository;

import com.easylang.activitymonitoring.model.ProjectChiefEditor;
import com.easylang.activitymonitoring.model.Role;
import com.easylang.activitymonitoring.model.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProjectChiefEditorRepository extends JpaRepository<ProjectChiefEditor, Long> {
    Optional<ProjectChiefEditor> findByProjectIdAndResponsibleTrue(Long projectId);

    boolean existsByProjectIdAndChiefEditorId(Long projectId, Long chiefEditorId);

    Optional<ProjectChiefEditor> findByProjectIdAndChiefEditorId(Long projectId, Long chiefEditorId);

    long countByChiefEditorIdAndResponsibleTrue(Long chiefEditorId);

    long countByChiefEditorId(Long chiefEditorId);

    @Query("""
            select editor from User editor
            where editor.active = true and editor.role = :role
              and exists (select a.id from ProjectChiefEditor a where a.chiefEditor = editor)
              and not exists (select a.id from ProjectChiefEditor a
                              where a.chiefEditor = editor and a.project.id = :projectId)
            order by editor.fullName, editor.id
            """)
    List<User> findExternalEditors(@Param("projectId") Long projectId, @Param("role") Role role);

    @Query("""
            select assignment
            from ProjectChiefEditor assignment
            join fetch assignment.project project
            where assignment.chiefEditor.id = :chiefEditorId
            order by lower(project.projectName), project.id
            """)
    List<ProjectChiefEditor> findAssignedProjects(@Param("chiefEditorId") Long chiefEditorId);

    @Query("""
            select assignment
            from ProjectChiefEditor assignment
            join fetch assignment.chiefEditor
            where assignment.project.id = :projectId
            order by assignment.responsible desc, lower(assignment.chiefEditor.fullName)
            """)
    List<ProjectChiefEditor> findAllByProjectIdWithEditor(@Param("projectId") Long projectId);

    @Query("""
            select assignment
            from ProjectChiefEditor assignment
            join fetch assignment.chiefEditor
            join assignment.project project
            where project.projectManager.id = :managerId
            """)
    List<ProjectChiefEditor> findAllForManagerWithEditor(@Param("managerId") Long managerId);
}
