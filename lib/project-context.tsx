'use client'

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { User } from '@supabase/supabase-js'

export type Project = {
  id: string
  name: string
  key: string | null
  owner_id: string
  created_at: string
}

type ProjectContextValue = {
  projects: Project[]
  currentProject: Project | null
  setCurrentProject: (p: Project | null) => void
  loadProjects: (user?: User) => Promise<void>
  loading: boolean
}

const ProjectContext = createContext<ProjectContextValue | null>(null)

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects]         = useState<Project[]>([])
  const [currentProject, setCurrentProject] = useState<Project | null>(null)
  const [loading, setLoading]           = useState(false)

  const loadProjects = useCallback(async (_user?: User) => {
    setLoading(true)
    const res = await fetch('/api/projects')
    if (res.ok) {
      const data: Project[] = await res.json()
      setProjects(data)
    }
    setLoading(false)
  }, [])

  return (
    <ProjectContext.Provider value={{ projects, currentProject, setCurrentProject, loadProjects, loading }}>
      {children}
    </ProjectContext.Provider>
  )
}

export function useProject() {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProject must be used within ProjectProvider')
  return ctx
}
