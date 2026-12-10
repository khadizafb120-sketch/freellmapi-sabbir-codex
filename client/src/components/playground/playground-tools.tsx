import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AudioLines, Clapperboard, Download, Image as ImageIcon, LoaderCircle, MessageSquareText, Puzzle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiFetch, API_BASE } from '@/lib/api'

type MediaModel = {
  modelId: string
  displayName: string
  modality: 'image' | 'video' | 'audio' | 'transcription'
  enabled: boolean
  keyCount: number
}
type MediaResponse = { models: MediaModel[] }
export type ToolMode = 'chat' | 'image' | 'audio' | 'video' | 'documentary' | 'skills'

const MODES: { id: ToolMode; icon: typeof MessageSquareText; label: string }[] = [
  { id: 'chat', icon: MessageSquareText, label: 'Chat' },
  { id: 'image', icon: ImageIcon, label: 'Image' },
  { id: 'audio', icon: AudioLines, label: 'Audio' },
  { id: 'video', icon: Clapperboard, label: 'Video' },
  { id: 'documentary', icon: Clapperboard, label: 'Documentary' },
  { id: 'skills', icon: Puzzle, label: 'Skills' },
]

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null)
  return body?.error?.message ?? body?.message ?? `Request failed (${res.status})`
}

/** Media and documentary controls that live in the authenticated Playground. */
export function PlaygroundTools({ apiKey, chatModel, mode, onModeChange, onUseSkill }: {
  apiKey?: string
  chatModel: string
  mode: ToolMode
  onModeChange: (mode: ToolMode) => void
  onUseSkill: (skill: string) => void
}) {
  const [model, setModel] = useState('auto')
  const [prompt, setPrompt] = useState('')
  const [voice, setVoice] = useState('alloy')
  const [docTopic, setDocTopic] = useState('')
  const [docScript, setDocScript] = useState('')
  const [resultUrl, setResultUrl] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [githubUrl, setGithubUrl] = useState('')
  const [skillFiles, setSkillFiles] = useState<string[]>([])
  const [skillPath, setSkillPath] = useState('')
  const [skillText, setSkillText] = useState('')
  const [skillConfirmed, setSkillConfirmed] = useState(false)

  const { data } = useQuery<MediaResponse>({ queryKey: ['media'], queryFn: () => apiFetch('/api/media') })
  const available = useMemo(() => (data?.models ?? []).filter(m => m.enabled && m.keyCount > 0), [data])
  const choices = mode === 'image' ? available.filter(m => m.modality === 'image')
    : mode === 'video' ? available.filter(m => m.modality === 'video')
      : mode === 'audio' ? available.filter(m => m.modality === 'audio') : []

  const selectMode = (next: ToolMode) => {
    onModeChange(next)
    setError('')
    setNotice('')
    setResultUrl('')
    if (next !== 'chat' && next !== 'documentary') setModel('auto')
  }

  const generate = async () => {
    if (!apiKey) { setError('Unified API key is not available.'); return }
    if (!prompt.trim()) { setError('Write a prompt first.'); return }
    const endpoint = mode === 'image' ? 'images/generations' : mode === 'video' ? 'videos/generations' : 'audio/speech'
    setBusy(true); setError(''); setResultUrl('')
    try {
      const body = mode === 'audio'
        ? { model, input: prompt.trim(), voice }
        : { model, prompt: prompt.trim() }
      const res = await fetch(`${API_BASE}/v1/${endpoint}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(await readError(res))
      if (mode === 'image') {
        const json = await res.json()
        const image = json.data?.[0]
        const url = image?.url ?? (image?.b64_json ? `data:image/png;base64,${image.b64_json}` : '')
        if (!url) throw new Error('The image provider returned no image.')
        setResultUrl(url)
      } else {
        const blob = await res.blob()
        setResultUrl(URL.createObjectURL(blob))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally { setBusy(false) }
  }

  const makeDocumentaryScript = async () => {
    if (!apiKey) { setError('Unified API key is not available.'); return }
    if (!docTopic.trim()) { setError('Enter a documentary topic first.'); return }
    setBusy(true); setError('')
    try {
      const res = await fetch(`${API_BASE}/v1/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: chatModel === 'auto' ? undefined : chatModel,
          messages: [{ role: 'user', content: `Write a documentary production plan in Bengali about: ${docTopic.trim()}. Include a narrated script divided into scenes, each scene's visual description, and a closing. Keep claims factual and mark anything that needs fact checking.` }],
        }),
      })
      if (!res.ok) throw new Error(await readError(res))
      const json = await res.json()
      setDocScript(json.choices?.[0]?.message?.content ?? '')
    } catch (err) { setError(err instanceof Error ? err.message : String(err)) }
    finally { setBusy(false) }
  }

  const downloadPlan = () => {
    const blob = new Blob([`# Documentary plan: ${docTopic}\n\n${docScript}`], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = 'documentary-plan.md'; link.click()
    URL.revokeObjectURL(url)
  }

  const downloadSkill = () => {
    const blob = new Blob([skillText], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = skillPath.split('/').pop() || 'SKILL.md'
    link.click()
    URL.revokeObjectURL(url)
  }

  const findGitHubSkill = async () => {
    setBusy(true); setError(''); setSkillFiles([]); setSkillText(''); setSkillPath(''); setSkillConfirmed(false)
    try {
      const parsed = new URL(githubUrl.trim())
      if (parsed.hostname !== 'github.com') throw new Error('Enter a public GitHub repository URL.')
      const [owner, repo] = parsed.pathname.split('/').filter(Boolean)
      if (!owner || !repo) throw new Error('Use a link like https://github.com/owner/repository')
      const repoResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo.replace(/\.git$/, ''))}`)
      if (!repoResponse.ok) throw new Error(repoResponse.status === 404 ? 'Repository not found or not public.' : `GitHub returned ${repoResponse.status}.`)
      const repository = await repoResponse.json()
      const treeResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo.replace(/\.git$/, ''))}/git/trees/${encodeURIComponent(repository.default_branch)}?recursive=1`)
      if (!treeResponse.ok) throw new Error(`Could not inspect repository files (${treeResponse.status}).`)
      const tree = await treeResponse.json()
      const paths = (tree.tree ?? []).filter((entry: { path?: string; type?: string }) => entry.type === 'blob' && /(^|\/)SKILL\.md$/i.test(entry.path ?? '')).map((entry: { path: string }) => entry.path).sort((a: string, b: string) => (a.toLowerCase() === 'skill.md' ? -1 : b.toLowerCase() === 'skill.md' ? 1 : a.localeCompare(b)))
      if (!paths.length) throw new Error('No SKILL.md file was found in this repository.')
      setSkillFiles(paths)
      const chosen = paths[0]
      setSkillPath(chosen)
      const raw = await fetch(`https://raw.githubusercontent.com/${owner}/${repo.replace(/\.git$/, '')}/${encodeURIComponent(repository.default_branch)}/${chosen.split('/').map(encodeURIComponent).join('/')}`)
      if (!raw.ok) throw new Error(`Could not download ${chosen} (${raw.status}).`)
      const content = await raw.text()
      if (content.length > 150_000) throw new Error('This SKILL.md is over the 150 KB preview limit.')
      setSkillText(content)
    } catch (err) { setError(err instanceof Error ? err.message : String(err)) }
    finally { setBusy(false) }
  }

  const chooseSkillFile = async (path: string) => {
    setSkillPath(path); setSkillText(''); setSkillConfirmed(false); setBusy(true); setError('')
    try {
      const parsed = new URL(githubUrl.trim())
      const [owner, repo] = parsed.pathname.split('/').filter(Boolean)
      const repoResponse = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo.replace(/\.git$/, ''))}`)
      if (!repoResponse.ok) throw new Error('Could not read repository information.')
      const repository = await repoResponse.json()
      const raw = await fetch(`https://raw.githubusercontent.com/${owner}/${repo.replace(/\.git$/, '')}/${encodeURIComponent(repository.default_branch)}/${path.split('/').map(encodeURIComponent).join('/')}`)
      if (!raw.ok) throw new Error(`Could not download ${path} (${raw.status}).`)
      const content = await raw.text()
      if (content.length > 150_000) throw new Error('This SKILL.md is over the 150 KB preview limit.')
      setSkillText(content)
    } catch (err) { setError(err instanceof Error ? err.message : String(err)) }
    finally { setBusy(false) }
  }

  return (
    <>
      {mode !== 'chat' && <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border bg-card p-1" role="tablist" aria-label="Playground tools">
        {MODES.map(item => {
          const Icon = item.icon
          return <button key={item.id} type="button" role="tab" aria-selected={mode === item.id} onClick={() => selectMode(item.id)} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${mode === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
            <Icon className="size-4" />{item.label}
          </button>
        })}
      </div>}

      <section className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto pb-3" aria-label="Selected Playground tool">
      {mode === 'chat' || mode === 'skills' ? null : mode === 'documentary' ? (
        <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div><h2 className="font-semibold">Documentary workflow</h2><p className="mt-1 text-sm text-muted-foreground">Create a script and scene plan, then use Image, Audio, or Video to make the assets with your configured models.</p></div>
          <label className="block space-y-2 text-sm"><span>Topic</span><textarea className="min-h-24 w-full rounded-xl border bg-background p-3" value={docTopic} onChange={e => setDocTopic(e.target.value)} placeholder="For example: life in the Sundarbans" /></label>
          <div className="flex flex-wrap gap-2"><Button onClick={makeDocumentaryScript} disabled={busy}>{busy && <LoaderCircle className="me-2 size-4 animate-spin" />}Create script and scene plan</Button>{docScript && <Button variant="outline" onClick={downloadPlan}><Download className="me-2 size-4" />Download plan</Button>}</div>
          {docScript && <>
            <textarea className="min-h-80 w-full rounded-xl border bg-background p-3 text-sm" value={docScript} onChange={e => setDocScript(e.target.value)} aria-label="Documentary script and scene plan" />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => { setPrompt(docScript); selectMode('audio') }}>Continue in Audio</Button>
              <Button variant="outline" onClick={() => { setPrompt(docScript); selectMode('video') }}>Continue in Video</Button>
              <Button variant="outline" onClick={() => { setPrompt(docScript); selectMode('image') }}>Continue in Image</Button>
            </div>
          </>}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div><h2 className="font-semibold">{MODES.find(m => m.id === mode)?.label} generation</h2><p className="mt-1 text-sm text-muted-foreground">Choose a configured model or Auto to let FreeLLMAPI route across available providers.</p></div>
          <label className="block space-y-2 text-sm"><span>Model</span><select className="h-10 w-full rounded-xl border bg-background px-3" value={model} onChange={e => setModel(e.target.value)}><option value="auto">Auto · provider fallback</option>{choices.map(m => <option key={`${m.modelId}-${m.displayName}`} value={m.modelId}>{m.displayName} · {m.modelId}</option>)}</select></label>
          <label className="block space-y-2 text-sm"><span>{mode === 'audio' ? 'Text to speak' : 'Prompt'}</span><textarea className="min-h-28 w-full rounded-xl border bg-background p-3" value={prompt} onChange={e => setPrompt(e.target.value)} placeholder={mode === 'audio' ? 'Write narration text' : 'Describe what you want to create'} /></label>
          {mode === 'audio' && <label className="block space-y-2 text-sm"><span>Voice</span><input className="h-10 w-full rounded-xl border bg-background px-3" value={voice} onChange={e => setVoice(e.target.value)} placeholder="alloy" /></label>}
          <Button onClick={generate} disabled={busy || choices.length === 0}>{busy && <LoaderCircle className="me-2 size-4 animate-spin" />}{mode === 'image' ? 'Generate image' : mode === 'video' ? 'Generate video' : 'Generate audio'}</Button>
          {choices.length === 0 && <p className="text-sm text-muted-foreground">No enabled {mode} model with a provider key is configured. Add one from Models or Keys.</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {resultUrl && mode === 'image' && <img className="max-h-[70dvh] w-full rounded-xl object-contain" src={resultUrl} alt="Generated result" />}
          {resultUrl && mode === 'video' && <video className="w-full rounded-xl" controls src={resultUrl} />}
          {resultUrl && mode === 'audio' && <audio className="w-full" controls src={resultUrl} />}
        </div>
      )}
      {mode === 'skills' && <div className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
        <div><h2 className="font-semibold">Import a GitHub Skill</h2><p className="mt-1 text-sm text-muted-foreground">Paste a public repository link. The Playground finds SKILL.md files and previews the selected instructions before you apply them.</p></div>
        <div className="flex flex-col gap-2 sm:flex-row"><input className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm" value={githubUrl} onChange={e => setGithubUrl(e.target.value)} placeholder="https://github.com/owner/repository" aria-label="GitHub repository URL" /><Button onClick={findGitHubSkill} disabled={busy || !githubUrl.trim()}>{busy && <LoaderCircle className="me-2 size-4 animate-spin" />}Find SKILL.md</Button></div>
        {skillFiles.length > 1 && <label className="block space-y-2 text-sm"><span>Skill file</span><select className="h-10 w-full rounded-xl border bg-background px-3" value={skillPath} onChange={e => chooseSkillFile(e.target.value)}>{skillFiles.map(path => <option key={path} value={path}>{path}</option>)}</select></label>}
        {skillText && <><pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border bg-background p-3 text-xs leading-relaxed">{skillText}</pre><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={skillConfirmed} onChange={e => setSkillConfirmed(e.target.checked)} /><span>I reviewed these instructions and want to add them to this Playground session.</span></label><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={downloadSkill}><Download className="me-2 size-4" />Download SKILL.md</Button><Button disabled={!skillConfirmed} onClick={() => { onUseSkill(skillText); setNotice('Skill instructions added to the session system prompt.') }}>Use this skill</Button></div><p className="text-xs text-muted-foreground">Imported instructions are sent to your model only. Scripts are not run. Any repository update or other external change still requires your explicit confirmation.</p></>}
        {error && mode === 'skills' && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {notice && mode === 'skills' && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      </div>}
      {error && mode !== 'skills' && mode !== 'image' && mode !== 'audio' && mode !== 'video' && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </section>
    </>
  )
}
