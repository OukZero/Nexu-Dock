// Ejecuta los scripts de PowerShell de resources/ps y devuelve su salida parseada.
import { execFile } from 'node:child_process'
import { app } from 'electron'
import { join } from 'node:path'

export type PsScript = 'audio.ps1' | 'system.ps1' | 'icon.ps1' | 'media.ps1'

function psDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'ps')
    : join(app.getAppPath(), 'resources', 'ps')
}

export function runPs<T = unknown>(script: PsScript, args: string[]): Promise<T> {
  const file = join(psDir(), script)
  return new Promise<T>((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file, ...args],
      { windowsHide: true, timeout: 20_000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error((stderr || err.message).trim()))
        const text = stdout.trim()
        try {
          resolve((text ? JSON.parse(text) : null) as T)
        } catch {
          reject(new Error(`Salida no válida de ${script}: ${text.slice(0, 200)}`))
        }
      }
    )
  })
}
