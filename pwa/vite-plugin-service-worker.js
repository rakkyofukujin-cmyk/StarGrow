import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const TEMPLATE = new URL('./sw.js', import.meta.url)

// ビルドで出来たファイルの一覧と、その中身から決まる版をService Workerに埋め込む
export default function serviceWorker() {
  return {
    name: 'stargrow-service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      const template = readFileSync(TEMPLATE, 'utf8')
      const hash = createHash('sha256').update(template)
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .filter((file) => file !== 'sw.js')
        .sort()
      for (const file of files) hash.update(file).update(readFileSync(join(dir, file)))

      // index.htmlは、実際に開かれるURL（末尾が/）で保存する
      const urls = files.map((file) => (file === 'index.html' ? './' : file))
      writeFileSync(
        join(dir, 'sw.js'),
        template
          .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
          .replace("['__FILES__']", JSON.stringify(urls)),
      )
    },
  }
}
