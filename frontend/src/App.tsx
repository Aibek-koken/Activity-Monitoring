import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { FeedbackProvider } from './components/Feedback'
import { ResettingRouteErrorBoundary } from './components/RouteErrorBoundary'
import { UnsavedChangesProvider } from './components/UnsavedChanges'
import { LoginPage } from './pages/LoginPage'
import { LandingPage } from './pages/LandingPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { TranslatorActivitiesPage } from './pages/TranslatorActivitiesPage'
import { TranslatorActivityDetailPage } from './pages/TranslatorActivityDetailPage'
import { ProjectManagerDashboardPage } from './pages/ProjectManagerDashboardPage'
import { ChiefEditorDashboardPage } from './pages/ChiefEditorDashboardPage'
import { ChiefEditorWorkloadPage } from './pages/ChiefEditorWorkloadPage'
import { ChiefEditorProjectsPage } from './pages/ChiefEditorProjectsPage'
import { ChiefEditorReviewDetailPage } from './pages/ChiefEditorReviewDetailPage'
import { ProjectManagerProgressPage } from './pages/ProjectManagerProgressPage'
import { ProjectManagerMonitoringPage } from './pages/ProjectManagerMonitoringPage'
import { ProjectManagerPerformancePage } from './pages/ProjectManagerPerformancePage'
import { ProjectManagerEditorsPage } from './pages/ProjectManagerEditorsPage'
import { ProjectManagerRequestsPage } from './pages/ProjectManagerRequestsPage'
import { ManagerProjectsPage } from './pages/ManagerProjectsPage'
import { ManagerProjectActivitiesPage } from './pages/ManagerProjectActivitiesPage'
import { ManagerNewActivityPage } from './pages/ManagerNewActivityPage'
import { ManagerActivityProgressPage } from './pages/ManagerActivityProgressPage'
import { ManagerActivityDetailPage } from './pages/ManagerActivityDetailPage'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FeedbackProvider>
        <UnsavedChangesProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute allowedRole="TRANSLATOR" />}>
            <Route element={<ResettingRouteErrorBoundary />}>
              <Route path="/translator" element={<TranslatorActivitiesPage />} />
              <Route path="/translator/activities/:activityId" element={<TranslatorActivityDetailPage section="overview" />} />
              <Route path="/translator/activities/:activityId/overview" element={<TranslatorActivityDetailPage section="overview" />} />
              <Route path="/translator/activities/:activityId/daily" element={<TranslatorActivityDetailPage section="daily" />} />
              <Route path="/translator/activities/:activityId/estimate" element={<TranslatorActivityDetailPage section="estimate" />} />
              <Route path="/translator/activities/:activityId/versions" element={<TranslatorActivityDetailPage section="versions" />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute allowedRole="CHIEF_EDITOR" />}>
            <Route element={<ResettingRouteErrorBoundary />}>
              <Route path="/chief-editor" element={<ChiefEditorProjectsPage />} />
              <Route path="/chief-editor/queue" element={<ChiefEditorDashboardPage />} />
              <Route path="/chief-editor/workload" element={<ChiefEditorWorkloadPage />} />
              <Route path="/chief-editor/projects" element={<Navigate replace to="/chief-editor" />} />
              <Route path="/chief-editor/reviews/:reviewId" element={<ChiefEditorReviewDetailPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute allowedRole="PROJECT_MANAGER" />}>
            <Route path="/project-manager" element={<ProjectManagerMonitoringPage />} />
            <Route path="/project-manager/staffing" element={<ProjectManagerDashboardPage />} />
            <Route path="/project-manager/projects" element={<ManagerProjectsPage />} />
            <Route path="/project-manager/projects/:projectId" element={<ManagerProjectActivitiesPage />} />
            <Route path="/project-manager/projects/:projectId/activities/new" element={<ManagerNewActivityPage />} />
            <Route path="/project-manager/projects/:projectId/activities/:activityId" element={<ManagerActivityProgressPage section="progress" />} />
            <Route path="/project-manager/projects/:projectId/activities/:activityId/progress" element={<ManagerActivityProgressPage section="progress" />} />
            <Route path="/project-manager/projects/:projectId/activities/:activityId/estimates" element={<ManagerActivityProgressPage section="estimates" />} />
            <Route path="/project-manager/projects/:projectId/activities/:activityId/assignment" element={<ManagerActivityProgressPage section="assignment" />} />
            <Route path="/project-manager/projects/:projectId/activities/:activityId/edit" element={<ManagerActivityDetailPage />} />
            <Route path="/project-manager/chief-editors" element={<ProjectManagerEditorsPage />} />
            <Route path="/project-manager/progress" element={<ProjectManagerProgressPage />} />
            <Route path="/project-manager/performance" element={<ProjectManagerPerformancePage />} />
            <Route path="/project-manager/monitoring" element={<Navigate replace to="/project-manager/progress" />} />
            <Route path="/project-manager/requests" element={<ProjectManagerRequestsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </UnsavedChangesProvider>
        </FeedbackProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
