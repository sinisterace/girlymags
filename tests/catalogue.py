import json
from pathlib import Path
from urllib.parse import urlsplit


catalogue = json.loads(Path('src/catalogue.json').read_text())
media = json.loads(Path('src/media.json').read_text())
files = {'shoot10','shoot11'}
assert len({item['id'] for item in catalogue}) == len(catalogue)
for item in catalogue:
    pages = item['pages']
    assert len(pages) >= 5
    for i in item.get('pairs', []):
        assert i % 2 and i+1 < len(pages) and i not in item.get('joins',[])
        assert pages[i]['file'] != pages[i+1]['file']
    for i in item.get('joins', []):
        assert i % 2 and i+1 < len(pages)
        if i != item.get('poster'):
            assert pages[i]['file']==pages[i+1]['file']
    sources = set()
    for page in pages:
        files.add(page['file'])
        u = urlsplit(page['archive'])
        assert u.scheme == 'https' and u.netloc in {'archive.org','selenapictures.org','www.teenvogue.com','www.tumblr.com'}
        if u.netloc=='www.tumblr.com':
            assert u.path.split('/')[2].isdigit()
            assert '@'+u.path.split('/')[1]+' ' in item['credit']
            sources.add(u.path.split('/')[1])
        else:
            sources.add(u.path.split('/')[2] if u.netloc=='archive.org' else u.query.split('&')[0])
    assert len(sources) == 1, (sources,item['id'])
assert len([issue for issue in catalogue if issue.get('coverage')]) == 23
assert sum(len(issue['pages']) for issue in catalogue) == 1306
assert files == set(media)
assert len(media) == len(set(media.values()))
for url in media.values():
    u = urlsplit(url)
    assert u.scheme == 'https' and u.netloc in {'archive.org','selenapictures.org','64.media.tumblr.com','assets.teenvogue.com'}
    assert not u.query and not u.fragment
print(len(catalogue),'entries and',len(files),'unique image references verified.')
