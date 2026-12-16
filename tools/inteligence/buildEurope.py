"""Regenerate the compatibility JPEG for clients released before 1.6.2."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import subprocess
import os

root = Path(__file__).resolve().parent
dest = root.parent.parent / 'supabase/functions/integro-inteligence/euAsset.ts'
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    bundle = Path(tmp) / 'europe.js'
    subprocess.run(['node_modules/.bin/esbuild', 'europe.js', '--bundle', '--global-name=EU',
                    '--outfile=' + str(bundle)], cwd=root, check=True)
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    page = browser.new_page()
    page.add_script_tag(path=str(bundle))
    jpg = page.evaluate("""async () => {
      const map = EU.europeMap({before:1,title:'Europa  /  União Europeia',outline:true})
      const im = new Image()
      im.src = 'data:image/png;base64,' + map.data
      await im.decode()
      const canvas = document.createElement('canvas')
      canvas.width = im.naturalWidth
      canvas.height = im.naturalHeight
      canvas.getContext('2d').drawImage(im,0,0)
      return canvas.toDataURL('image/jpeg',.91).split(',')[1]
    }""")
    browser.close()
    dest.write_text("// Atlas raster for clients without the local EU layer. Source: tools/inteligence/europe.js\nexport const euJPEG='"+jpg+"'\n", encoding='ascii')
