"""Embed the canonical pet-friends view into Home with isolated bindings/styles."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'miniprogram/pages/pet-friends'
host=ROOT/'miniprogram/pages/community'
css=(source/'index.wxss').read_text()
classes=set(re.findall(r'\.([a-zA-Z][\w-]*)',css))
def prefix_classes(text):
    for name in sorted(classes,key=len,reverse=True):
        text=re.sub(r'(?<![\w-])'+re.escape(name)+r'(?![\w-])','pf-'+name,text)
    return text
markup=(source/'index.wxml').read_text()
keys=set('imageReady preloadPhotos detailCard trialFriendDetails canTrial trial trialLikes daily dailySummary emptyTitle emptyNote loading busy error pets selectedPetId own items card matches filters filterCount sheet swipeChoice dragX dragAngle dragLabel imageFailed matched draft groups traits districts filterDraft preferenceGroups ownIdentity'.split())
def binding(m):
    # Preserve string literals and loop aliases; qualify only state root names.
    text=re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|(?<![\w.])[A-Za-z_$][\w$]*",lambda t: 'friendship.'+t[0] if t[0] in keys else t[0],m[1])
    return '{{'+text+'}}'
markup=re.sub(r'{{([\s\S]*?)}}',binding,markup)
markup=re.sub(r'((?:bind|catch)[\w:]*=")([A-Za-z]\w*)(")',lambda m:m[1]+'friendship'+m[2][0].upper()+m[2][1:]+m[3],markup)
def class_value(value):
    chunks=re.split(r'({{[\s\S]*?}})',value)
    def expression(chunk):
        def literal(m):
            # Compared values are application state, even when a CSS class has
            # the same name (like/skip). Only emitted class names get a prefix.
            comparison=r'(?:===|!==|==|!=|<=|>=|<|>)'
            if re.search(comparison+r'\s*$',chunk[:m.start()]) or re.match(r'\s*'+comparison,chunk[m.end():]):
                return m[0]
            return "'"+prefix_classes(m[1])+"'"
        return re.sub(r"'([^']*)'",literal,chunk)
    return ''.join(expression(chunk) if chunk.startswith('{{') else prefix_classes(chunk) for chunk in chunks)
markup=re.sub(r'class="([^"]*)"',lambda m:'class="'+class_value(m[1])+'"',markup)
css=re.sub(r'\.([a-zA-Z][\w-]*)',lambda m:'.pf-'+m[1],css)
css=re.sub(r'^page\{[^}]*\}', '',css)
css+='\n.friendship-panel .pf-friend-page{padding:20rpx 4rpx}.friendship-panel .pf-trial-page{padding-top:0;padding-bottom:6rpx}.friendship-panel{background:#fffdfc;border-radius:24rpx}\n'
# Source views stay canonical. Generated regions must be refreshed with this script.
p=host/'index.wxml';text=p.read_text();start='<!-- FRIENDSHIP SURFACE START -->';end='<!-- FRIENDSHIP SURFACE END -->'
block=start+'\n<view wx:if="{{feed === \'friends\' && friendship}}" class="friendship-panel">\n'+markup+'\n</view>\n'+end
if start in text:text=re.sub(re.escape(start)+r'[\s\S]*?'+re.escape(end),lambda _:block,text)
else:text=text.replace('  <view wx:if="{{feed === \'activities\' && calendar}}"',block+'\n  <view wx:if="{{feed === \'activities\' && calendar}}"',1)
p.write_text(text)
p=host/'index.wxss';text=p.read_text();start='/* FRIENDSHIP SURFACE START */';end='/* FRIENDSHIP SURFACE END */';block=start+'\n'+css+'\n'+end
if start in text:text=re.sub(re.escape(start)+r'[\s\S]*?'+re.escape(end),lambda _:block,text)
else:text+='\n'+block+'\n'
p.write_text(text)
