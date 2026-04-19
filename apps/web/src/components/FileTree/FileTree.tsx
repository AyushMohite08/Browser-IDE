import { useState } from 'react'
import { useFileStore } from '../../store/fileStore'
import { FILE_ICON_COLOR, getFileIconLabel } from '../../lib/fileUtils'

interface TreeNode {
  name: string
  path: string
  type: 'file' | 'folder'
  children?: TreeNode[]
  language?: string
}

function buildTree(files: Record<string, { path: string; language: string }>): TreeNode[] {
  const root: Record<string, any> = {}

  Object.values(files).forEach((file) => {
    const parts = file.path.split('/')
    let current = root

    parts.forEach((part, index) => {
      if (!current[part]) {
        current[part] = index === parts.length - 1
          ? { __file: true, path: file.path, language: file.language }
          : {}
      }
      if (index < parts.length - 1) {
        current = current[part]
      }
    })
  })

  function toNodes(obj: Record<string, any>, parentPath = ''): TreeNode[] {
    return Object.entries(obj)
      .map(([name, value]) => {
        const path = parentPath ? `${parentPath}/${name}` : name
        if (value.__file) {
          return { name, path: value.path, type: 'file' as const, language: value.language }
        }
        return {
          name,
          path,
          type: 'folder' as const,
          children: toNodes(value, path),
        }
      })
      .sort((a, b) => {
        // Folders first, then files, both alphabetical
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
        return a.name.localeCompare(b.name)
      })
  }

  return toNodes(root)

}

interface FileNodeProps {
  node: TreeNode
  depth: number
}

function FileNode({ node, depth }: FileNodeProps) {
  const { activeFile, setActiveFile } = useFileStore()
  const isActive = activeFile === node.path

  return (
    <div
      onClick={() => setActiveFile(node.path)}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
      className={`flex items-center gap-2 py-[3px] pr-2 rounded text-xs cursor-pointer select-none transition-colors ${
        isActive
          ? 'bg-[#37373d] text-[#cccccc]'
          : 'text-[#858585] hover:bg-[#2a2d2e] hover:text-[#cccccc]'
      }`}
    >
      <span className={`text-[10px] font-medium flex-shrink-0 ${FILE_ICON_COLOR[node.language!] ?? 'text-[#858585]'}`}>
        {getFileIconLabel(node.language!)}
      </span>
      <span className="truncate">{node.name}</span>
    </div>
  )
}

interface FolderNodeProps {
  node: TreeNode
  depth: number
}

function FolderNode({ node, depth }: FolderNodeProps) {
  const [open, setOpen] = useState(true)

  return (
    <div>
      <div
        onClick={() => setOpen((o) => !o)}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className="flex items-center gap-1.5 py-[3px] pr-2 rounded text-xs cursor-pointer select-none text-[#cccccc] hover:bg-[#2a2d2e] transition-colors"
      >
        <span className="text-[#858585] text-[10px] w-3 flex-shrink-0">
          {open ? '▾' : '▸'}
        </span>
        <span className="text-[#dcb67a] text-[10px] flex-shrink-0">DIR</span>
        <span className="truncate">{node.name}</span>
      </div>
      {open && node.children?.map((child) =>
        child.type === 'folder'
          ? <FolderNode key={child.path} node={child} depth={depth + 1} />
          : <FileNode key={child.path} node={child} depth={depth + 1} />
      )}
    </div>
  )
}

export function FileTree() {
  const files = useFileStore((s) => s.files)
  const tree = buildTree(files)

  return (
    <div className="flex flex-col py-1 gap-0">
      {tree.map((node) =>
        node.type === 'folder'
          ? <FolderNode key={node.path} node={node} depth={0} />
          : <FileNode key={node.path} node={node} depth={0} />
      )}
    </div>
  )
}
