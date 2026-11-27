import { Route, Routes } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { LoadingPage } from '@/pages/LoadingPage'

const EntityList = lazy(() => import('@/pages/Entities/EntityList'))
const EntityPage = lazy(() => import('@/pages/Entities/EntityPage'))
const QuestList = lazy(() => import('@/pages/Quests/QuestList'))
const QuestPage = lazy(() => import('@/pages/Quests/QuestPage'))
const RecordPage = lazy(() => import('@/pages/Records/RecordPage').then(({ RecordPage }) => ({ default: RecordPage })))
const SettingsPage = lazy(() => import('@/pages/Settings/SettingsPage'))
const EntityLayout = lazy(() => import('@/pages/Entities/EntityLayout'))
const EntityEditPage = lazy(() => import('@/pages/Entities/EntityEditPage'))
const QuestEditPage = lazy(() => import('@/pages/Quests/QuestEditPage'))
const GameCreateEditPage = lazy(() => import('@/pages/Games/GameCreateEditPage'))
const NotesPage = lazy(() => import('@/pages/Notes/NotesPage'))

const AppRouter = () => {
  return (
    <Suspense fallback={<LoadingPage />}>
    <Routes>
        <Route path="/" element={<RecordPage />} />

        <Route path=":entityType" element={<EntityLayout />}>
          <Route index element={<EntityList />} />
          <Route path=":ext" element={<EntityPage />} />
          <Route path="new" element={<EntityEditPage />} />
          <Route path=":ext/edit" element={<EntityEditPage />} />
        </Route>

        <Route path="quests">
          <Route index element={<QuestList />} />
          <Route path=":ext" element={<QuestPage />} />
          <Route path="new" element={<QuestEditPage />} />
          <Route path=":ext/edit" element={<QuestEditPage />} />
        </Route>

        <Route path="games">
          <Route path="new" element={<GameCreateEditPage />} />
          <Route path=":ext/edit" element={<GameCreateEditPage />} />
        </Route>

        <Route path="settings" element={<SettingsPage />} />
        <Route path="notes" element={<NotesPage />} />
    </Routes>
    </Suspense>
  )
}

export default AppRouter
