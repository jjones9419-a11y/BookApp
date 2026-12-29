
const $=id=>document.getElementById(id);
const THEME_KEY='my-book-catalogue-theme-v1';
function applyTheme(theme){
 document.documentElement.dataset.theme=theme;
 const dark=theme==='dark';
 $('themeBtn').textContent=dark?'☀ Light mode':'☾ Dark mode';
 $('themeBtn').setAttribute('aria-pressed',String(dark));
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=dark?'#20211f':'#f8f5ef';
}
let savedTheme='light';
try{savedTheme=localStorage.getItem(THEME_KEY)==='dark'?'dark':'light'}catch(e){}
applyTheme(savedTheme);
$('themeBtn').addEventListener('click',()=>{
 const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
 try{localStorage.setItem(THEME_KEY,next)}catch(e){}
 applyTheme(next);
});

const DB='my-book-catalogue-v1';
const SAFETY_DB=DB+'-safety-copy';
let books=[],storageProblem=null;
try{
 const raw=localStorage.getItem(DB);
 if(raw===null){books=[];}else{
  const parsed=JSON.parse(raw);
  if(!Array.isArray(parsed))throw new Error('Unexpected library data format');
  books=parsed;
 }
}catch(e){storageProblem=e;books=[];}
let view='list',stream=null,detector=null,scanActive=false,currentLibraryView='all',currentPage='library',activeShelf='all';
let lastDeletedBook=null,undoTimer=null,longPressTimer=null,longPressTriggered=false,pressedCard=null,swipeStartX=0,swipeStartY=0,updatingBookId=null;
const save=()=>{
 if(storageProblem){alert('Your saved library could not be read safely. Saving is paused to protect your data. Please export or recover a backup before making changes.');return}
 try{
  const previous=localStorage.getItem(DB);
  if(previous){
   const parsedPrevious=JSON.parse(previous);
   if(Array.isArray(parsedPrevious)&&parsedPrevious.length)localStorage.setItem(SAFETY_DB,previous);
  }
  localStorage.setItem(DB,JSON.stringify(books));render();
 }catch(e){alert('The library could not be saved. Your previous saved copy has been left untouched. Please export a backup and check available device storage.')}
};
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function coverHue(value){let hash=0;for(const char of String(value||''))hash=(hash*31+char.charCodeAt(0))|0;return Math.abs(hash)%360}
function coverUrl(isbn){const clean=String(isbn||'').replace(/[^0-9Xx]/g,'');return clean?'https://covers.openlibrary.org/b/isbn/'+encodeURIComponent(clean)+'-L.jpg?default=false':''}
function parseShelfNames(value){return [...new Set(String(value||'').split(',').map(name=>name.trim()).filter(Boolean))]}
function render(){
 renderInsights();renderJourney();renderShelves();renderSeries();
 const q=$('search').value.toLowerCase().trim(),sort=$('sort').value;
 const shelfSelect=$('shelfFilter'),oldShelf=shelfSelect.value;
 const shelfNames=[...new Set(books.flatMap(b=>parseShelfNames(b.shelves)))].sort((a,b)=>a.localeCompare(b));
 shelfSelect.innerHTML='<option value="all">All shelves</option>'+shelfNames.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
 shelfSelect.value=shelfNames.includes(oldShelf)?oldShelf:'all';
 if(activeShelf!=='all'&&!shelfNames.includes(activeShelf))activeShelf='all';
 shelfSelect.value=activeShelf;
 const genreSelect=$('genreFilter'),oldGenre=genreSelect.value;
 const genres=[...new Set(books.map(b=>String(b.genre||'').split(/[,;|]/)[0].trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 genreSelect.innerHTML='<option value="all">All genres</option>'+genres.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('');
 genreSelect.value=genres.includes(oldGenre)?oldGenre:'all';
 let arr=books.filter(b=>{
  const matchesSearch=[b.title,b.author,b.isbn,b.genre,b.description,...parseShelfNames(b.shelves)].join(' ').toLowerCase().includes(q);
  const matchesView=currentLibraryView==='all'||(b.status||'To Read')===currentLibraryView;
  const firstGenre=String(b.genre||'').split(/[,;|]/)[0].trim();
  const matchesGenre=genreSelect.value==='all'||firstGenre===genreSelect.value;
  const matchesShelf=shelfSelect.value==='all'||parseShelfNames(b.shelves).includes(shelfSelect.value);
  return matchesSearch&&matchesView&&matchesGenre&&matchesShelf;
 });
 arr.sort((a,b)=>sort==='author'?(a.author||'').localeCompare(b.author||''):sort==='newest'?(b.added||0)-(a.added||0):(a.title||'').localeCompare(b.title||''));
 $('count').textContent=books.length;
 $('shown').textContent=arr.length===books.length?'Your collection':`Showing ${arr.length} of ${books.length}`;
 document.querySelectorAll('.bottom-nav button').forEach(n=>n.classList.toggle('active',n.dataset.view===currentLibraryView));
 const root=$('books');root.className=view;root.innerHTML='';
 if(!arr.length){root.innerHTML=`<div class="empty">${books.length?'No books match your search or filter.':'<strong>Your bookshelf is empty.</strong><br><br>Scan a barcode or add your first book manually.'}</div>`;return}
 for(const b of arr){
  const card=document.createElement('article');card.className='book';card.dataset.bookId=b.id;card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Open details for '+(b.title||'book'));
  const image=b.cover||coverUrl(b.isbn);
  const cover=image?`<img src="${esc(image)}" alt="Cover of ${esc(b.title)}" loading="lazy">`:`<div class="cover-art" style="--jacket-hue:${coverHue(b.title)}"><span class="cover-art-rule"></span><span class="cover-art-title">${esc(b.title)}</span><span class="cover-art-author">${esc(b.author||'')}</span><span class="cover-art-rule bottom"></span></div>`;
  const isToBuy=(b.status||'To Read')==='To Buy';
  const terms=[b.title,b.author].filter(Boolean).join(' ')||b.isbn||'';
  const search=encodeURIComponent(b.isbn||terms);
  const shops=isToBuy?`<div class="book-shop-links"><a href="https://www.amazon.co.uk/s?k=${search}" target="_blank" rel="noopener">Amazon</a><a href="https://www.abebooks.co.uk/servlet/SearchResults?kn=${encodeURIComponent(terms)}" target="_blank" rel="noopener">AbeBooks</a><a href="https://www.worldofbooks.com/en-gb/search?q=${search}" target="_blank" rel="noopener">World of Books</a></div>`:'';
  card.innerHTML=`<div class="cover">${cover}</div><div class="info"><div class="title">${esc(b.title)}</div><div class="author">${esc(b.author||'Author unknown')}</div><div class="book-tags"><span class="status-pill ${(b.status||'To Read')==='Read'?'read':(b.status||'To Read')==='Reading'?'reading':isToBuy?'tobuy':''}">${esc(b.status||'To Read')}</span><span class="status-pill format-pill">${esc(b.format||'Paperback')}</span></div>${isToBuy?shops:(b.genre?`<div class="genre">${esc(b.genre)}</div>`:'')}${b.status==='Read'?`<div class="rating-stars card-rating" aria-label="${safeRating(b.rating)?safeRating(b.rating)+' out of 5 stars':'Not yet rated'}">${'★'.repeat(safeRating(b.rating))}${'☆'.repeat(5-safeRating(b.rating))}</div>`:''}</div>`;
  const img=card.querySelector('img');
  if(img){
   img.dataset.fallbackTried='0';
   img.onerror=()=>{
    if(img.dataset.fallbackTried==='0'){
     img.dataset.fallbackTried='1';
     const fallback=coverUrl(b.isbn);
     if(fallback&&img.src!==fallback){img.src=fallback;return}
    }
    const fallbackArt=document.createElement('div');fallbackArt.className='cover-art';fallbackArt.style.setProperty('--jacket-hue',coverHue(b.title));fallbackArt.innerHTML='<span class="cover-art-rule"></span><span class="cover-art-title"></span><span class="cover-art-author"></span><span class="cover-art-rule bottom"></span>';fallbackArt.querySelector('.cover-art-title').textContent=b.title||'Untitled';fallbackArt.querySelector('.cover-art-author').textContent=b.author||'';img.replaceWith(fallbackArt);
   };
  }
  root.append(card);
 }
}

function safeDate(value){
 if(!value)return null;
 const match=String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if(!match)return null;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const date=new Date(year,month-1,day);
 return date.getFullYear()===year&&date.getMonth()===month-1&&date.getDate()===day?date:null;
}
function safeRating(value){const rating=Number(value);return Number.isInteger(rating)&&rating>=1&&rating<=5?rating:0}
function dateLabel(date){
 return date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
}

const GOAL_KEY='my-book-catalogue-preview-reading-goal-v1';
function readGoal(){
 try{const value=Number(localStorage.getItem(GOAL_KEY));return Number.isFinite(value)&&value>=1&&value<=500?Math.round(value):30}catch(e){return 30}
}
function renderInsights(){
 const root=$('insightsContent');if(!root)return;
 const total=books.length,read=books.filter(b=>b.status==='Read').length;
 const reading=books.filter(b=>b.status==='Reading').length;
 const toRead=books.filter(b=>(b.status||'To Read')==='To Read').length;
 const toBuy=books.filter(b=>b.status==='To Buy').length;
 const rated=books.filter(b=>b.status==='Read'&&safeRating(b.rating)>0);
 const average=rated.length?(rated.reduce((sum,b)=>sum+safeRating(b.rating),0)/rated.length).toFixed(1):'—';
 const now=new Date(),months=[];
 for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({year:d.getFullYear(),month:d.getMonth(),label:d.toLocaleDateString(undefined,{month:'short'}),count:0})}
 let datedRead=0;
 books.forEach(b=>{if(b.status==='Read'){const d=safeDate(b.finishedAt);if(d){datedRead++;const m=months.find(x=>x.year===d.getFullYear()&&x.month===d.getMonth());if(m)m.count++}}});
 const max=Math.max(1,...months.map(m=>m.count));
 const bars=months.map(m=>'<div class="month-column"><div class="month-bar-wrap"><div class="month-bar" style="height:'+Math.max(3,m.count/max*100)+'%"></div></div><strong>'+m.count+'</strong><span>'+m.label+'</span></div>').join('');
 const years=[...new Set([now.getFullYear(),...books.map(b=>safeDate(b.finishedAt)?.getFullYear()).filter(Boolean)])].sort((a,b)=>b-a);
 const yearOptions=years.map(y=>'<option value="'+y+'">'+y+'</option>').join('');
 const goal=readGoal();
 const yearReadCount=books.filter(b=>b.status==='Read'&&safeDate(b.finishedAt)?.getFullYear()===now.getFullYear()).length;
 const readBooks=books.filter(b=>b.status==='Read');
 const topGenreCounts=new Map(),topAuthorCounts=new Map();
 readBooks.forEach(b=>{
  const genre=String(b.genre||'Uncategorised').split(/[,;|]/)[0].trim()||'Uncategorised';
  const author=String(b.author||'Unknown author').trim();
  topGenreCounts.set(genre,(topGenreCounts.get(genre)||0)+1);
  topAuthorCounts.set(author,(topAuthorCounts.get(author)||0)+1);
 });
 const topGenre=[...topGenreCounts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 const topAuthor=[...topAuthorCounts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 const topRated=rated.slice().sort((a,b)=>safeRating(b.rating)-safeRating(a.rating))[0];
 root.innerHTML='<div class="stats-grid">'+
 '<article class="stat-card"><span>Total collection</span><strong>'+total+'</strong></article>'+
 '<article class="stat-card"><span>Books finished</span><strong>'+read+'</strong></article>'+
 '<article class="stat-card"><span>Currently reading</span><strong>'+reading+'</strong></article>'+
 '<article class="stat-card"><span>To read</span><strong>'+toRead+'</strong></article>'+
 '<article class="stat-card"><span>To buy</span><strong>'+toBuy+'</strong></article>'+
 '<article class="stat-card"><span>Average rating</span><strong>'+average+(average==='—'?'':' / 5')+'</strong><small>'+rated.length+' rated books</small></article></div>'+
 '<article class="insight-panel goal-panel"><div class="panel-heading"><div><h3>Annual reading goal</h3><p class="muted-copy">Books finished this calendar year, using recorded finish dates.</p></div></div><div class="goal-progress"><strong id="goalCount">'+yearReadCount+'</strong><span>of '+goal+' books</span></div><div class="goal-track"><span style="width:'+Math.min(100,yearReadCount/goal*100)+'%"></span></div><div class="goal-controls"><label for="goalTarget">My target</label><input id="goalTarget" type="number" min="1" max="500" value="'+goal+'"><button type="button" id="saveGoal">Save goal</button><span id="goalMessage" role="status"></span></div></article>'+
 '<article class="insight-panel"><h3>Books finished · last six months</h3><p class="muted-copy">Based on finish dates saved in your catalogue.</p><div class="month-chart">'+bars+'</div></article>'+
 '<article class="insight-panel taste-panel"><h3>Your reading taste</h3><p class="muted-copy">Based on books currently marked Read.</p><div class="taste-grid"><div><span>Most-read genre</span><strong>'+(topGenre?esc(topGenre[0])+' · '+topGenre[1]:'Not enough data')+'</strong></div><div><span>Most-read author</span><strong>'+(topAuthor?esc(topAuthor[0])+' · '+topAuthor[1]:'Not enough data')+'</strong></div><div><span>Highest-rated book</span><strong>'+(topRated?esc(topRated.title)+' · '+safeRating(topRated.rating)+'/5':'No rated books yet')+'</strong></div></div></article>'+
 '<article class="insight-panel annual-panel"><div class="panel-heading"><div><h3>Your annual reading review</h3><p class="muted-copy">A snapshot of a year in books.</p></div><select id="reviewYear" aria-label="Choose review year">'+yearOptions+'</select></div><div id="annualReview"></div></article>'+
 '<p class="data-footnote">'+datedRead+' of '+read+' books marked Read have a finish date. Older books without a recorded date are included in your totals, but not in date-based charts or reviews.</p>';
 $('saveGoal').onclick=()=>{
  const input=$('goalTarget'),value=Number(input.value),message=$('goalMessage');
  if(!Number.isInteger(value)||value<1||value>500){message.textContent='Choose a number from 1 to 500.';return}
  try{localStorage.setItem(GOAL_KEY,String(value));message.textContent='Goal saved.';renderInsights()}catch(e){message.textContent='Could not save the goal on this device.'}
 };
 $('reviewYear').onchange=renderAnnualReview;
 renderAnnualReview();
}
function renderAnnualReview(){
 const root=$('annualReview');if(!root)return;
 const year=Number($('reviewYear').value),finished=books.filter(b=>safeDate(b.finishedAt)?.getFullYear()===year);
 const genreCounts=new Map(),authorCounts=new Map();
 finished.forEach(b=>{
  const genre=String(b.genre||'Uncategorised').split(/[,;|]/)[0].trim()||'Uncategorised';
  genreCounts.set(genre,(genreCounts.get(genre)||0)+1);
  const author=String(b.author||'Unknown author').trim();
  authorCounts.set(author,(authorCounts.get(author)||0)+1);
 });
 const favouriteGenre=[...genreCounts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 const mostReadAuthor=[...authorCounts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 const favourite=finished.filter(b=>safeRating(b.rating)>0).sort((a,b)=>safeRating(b.rating)-safeRating(a.rating))[0];
 const monthCounts=Array(12).fill(0);finished.forEach(b=>{const d=safeDate(b.finishedAt);if(d)monthCounts[d.getMonth()]++});
 const busiest=Math.max(0,...monthCounts),busiestMonth=busiest?new Date(year,monthCounts.indexOf(busiest),1).toLocaleDateString(undefined,{month:'long'}):'—';
 const safeTitle=value=>String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 root.innerHTML='<div class="review-stats"><div><strong>'+finished.length+'</strong><span>books finished</span></div><div><strong>'+genreCounts.size+'</strong><span>genres explored</span></div><div><strong>'+busiestMonth+'</strong><span>busiest month</span></div></div>'+
 '<div class="review-highlights">'+
 '<p><span>Most-read genre</span><strong>'+(favouriteGenre?safeTitle(favouriteGenre[0])+' ('+favouriteGenre[1]+')':'Not enough dated books yet')+'</strong></p>'+
 '<p><span>Most-read author</span><strong>'+(mostReadAuthor?safeTitle(mostReadAuthor[0])+' ('+mostReadAuthor[1]+')':'Not enough dated books yet')+'</strong></p>'+
 '<p><span>Highest-rated read</span><strong>'+(favourite?safeTitle(favourite.title)+' · '+safeRating(favourite.rating)+'/5':'No rated books with a finish date')+'</strong></p></div>'+
 '<p class="data-footnote">This review uses finish dates recorded for '+year+' only. It does not assume dates for books without them.</p>';
}
function renderShelves(){
 const root=$('shelvesContent');if(!root)return;
 const groups=new Map();
 books.forEach(book=>parseShelfNames(book.shelves).forEach(name=>{if(!groups.has(name))groups.set(name,[]);groups.get(name).push(book)}));
 const names=[...groups.keys()].sort((a,b)=>a.localeCompare(b));
 if(!names.length){root.innerHTML='<div class="journey-empty"><strong>Your shelves are ready to be created.</strong><p>Edit any book and enter one or more names in Custom shelves, separated by commas. Your shelves will appear here automatically.</p></div>';return}
 root.innerHTML='<div class="shelf-grid">'+names.map(name=>'<button type="button" class="shelf-card" data-shelf="'+esc(name)+'"><span class="shelf-symbol">▤</span><strong>'+esc(name)+'</strong><span>'+groups.get(name).length+' '+(groups.get(name).length===1?'book':'books')+'</span></button>').join('')+'</div>';
 root.querySelectorAll('[data-shelf]').forEach(button=>button.addEventListener('click',()=>{activeShelf=button.dataset.shelf;$('shelfFilter').value=activeShelf;document.querySelector('.page-nav [data-page="library"]').click()}));
}
function renderSeries(){
 const root=$('seriesContent');if(!root)return;
 const groups=new Map();
 books.filter(b=>String(b.seriesName||'').trim()).forEach(book=>{const name=book.seriesName.trim();if(!groups.has(name))groups.set(name,[]);groups.get(name).push(book)});
 const names=[...groups.keys()].sort((a,b)=>a.localeCompare(b));
 if(!names.length){root.innerHTML='<div class="journey-empty"><strong>No series added yet.</strong><p>Edit a book and fill in Series / collection. Add a book number if you want to keep volumes in order.</p></div>';return}
 root.innerHTML=names.map(name=>{
  const items=groups.get(name).sort((a,b)=>{const x=String(a.seriesNumber||'').trim()?Number(a.seriesNumber):NaN,y=String(b.seriesNumber||'').trim()?Number(b.seriesNumber):NaN;if(Number.isFinite(x)&&Number.isFinite(y)&&x!==y)return x-y;if(Number.isFinite(x)&&!Number.isFinite(y))return -1;if(!Number.isFinite(x)&&Number.isFinite(y))return 1;return String(a.title||'').localeCompare(String(b.title||''))});
  return '<article class="series-panel"><h3>'+esc(name)+'</h3><p class="muted-copy">'+items.length+' '+(items.length===1?'book':'books')+'</p><ol>'+items.map(b=>'<li><span>'+(b.seriesNumber?'Book '+esc(b.seriesNumber)+' · ':'')+esc(b.title||'Untitled book')+'</span><em>'+esc(b.status||'To Read')+'</em></li>').join('')+'</ol></article>';
 }).join('');
}
function renderJourney(){
 const root=$('journeyContent');if(!root)return;
 const events=[];
 books.forEach(b=>{
  const started=safeDate(b.startedAt),finished=safeDate(b.finishedAt);
  if(started)events.push({date:started,type:'Started reading',book:b});
  if(finished)events.push({date:finished,type:'Finished reading',book:b});
 });
 events.sort((a,b)=>b.date-a.date);
 if(!events.length){
  root.innerHTML='<div class="journey-empty"><strong>Your reading journey starts here.</strong><p>When you mark a book as Reading or Read, its dates will appear here. You can also add dates when editing a book.</p></div>';
  return;
 }
 const grouped=new Map();
 events.forEach(event=>{const key=event.date.getFullYear()+'-'+String(event.date.getMonth()+1).padStart(2,'0');if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(event)});
 root.innerHTML='<div class="timeline">'+[...grouped.entries()].map(([key,items])=>{
  const [year,month]=key.split('-').map(Number),heading=new Date(year,month-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'});
  return '<section class="timeline-month"><h3>'+heading+'</h3><div class="timeline-events">'+items.map(event=>'<article class="timeline-event"><span class="timeline-dot"></span><div><time>'+dateLabel(event.date)+'</time><strong>'+String(event.book.title||'Untitled book').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))+'</strong><span>'+event.type+'</span></div></article>').join('')+'</div></section>';
 }).join('')+'</div><p class="data-footnote">Only dates already recorded in your catalogue are shown. No dates have been guessed or added.</p>';
}
document.querySelectorAll('.page-nav button').forEach(button=>button.addEventListener('click',()=>{
 currentPage=button.dataset.page;
 document.body.dataset.page=currentPage;
 document.querySelectorAll('.page-nav button').forEach(item=>item.classList.toggle('active',item===button));
 document.querySelectorAll('.page-panel').forEach(panel=>{
  const active=panel.id===currentPage+'Page';panel.hidden=!active;panel.classList.toggle('active',active);
 });
 // Refresh each page when it is opened, so its content is present even
 // if the browser restored the page without running the initial render.
 if(currentPage==='library')render();
 if(currentPage==='insights')renderInsights();
 if(currentPage==='journey')renderJourney();
 if(currentPage==='shelves')renderShelves();
 if(currentPage==='series')renderSeries();
 window.scrollTo({top:0,behavior:'smooth'});
}));

if(storageProblem){
 const notice=$('dataNotice');notice.hidden=false;
 notice.textContent='Your saved library could not be read. The app has paused saving to protect your books. Do not clear browser data; use Restore or contact support for help.';
}

function openForm(b={}){
 $('bookForm').reset();$('bookId').value=b.id||'';
 $('formHeading').textContent=b.id?'Edit book':'Add a book';
 for(const k of ['title','author','description','genre','year','publisher','isbn','notes'])$(k).value=b[k]||'';
 $('customShelves').value=Array.isArray(b.shelves)?b.shelves.join(', '):(b.shelves||'');
 $('seriesName').value=b.seriesName||'';$('seriesNumber').value=b.seriesNumber||'';
 $('bookFormat').value=b.format||'Paperback';
 $('readingStatus').value=b.status||'To Read';
 $('bookRating').value=b.rating||'';
 $('ratingField').hidden=$('readingStatus').value!=='Read';
 $('startedAt').value=b.startedAt||'';$('finishedAt').value=b.finishedAt||'';
 $('editDialog').showModal();$('title').focus();
}
$('bookForm').addEventListener('submit',e=>{
 e.preventDefault();if(storageProblem){alert('Saving is paused because the saved library could not be read safely.');return}const id=$('bookId').value,old=books.find(b=>b.id===id)||{};
 const b={...old,id:id||crypto.randomUUID(),added:old.added||Date.now()};
 for(const k of ['title','author','description','genre','year','publisher','isbn','notes'])b[k]=$(k).value.trim();
 b.shelves=parseShelfNames($('customShelves').value);
 b.seriesName=$('seriesName').value.trim();b.seriesNumber=$('seriesNumber').value.trim();
 const newStatus=$('readingStatus').value,oldStatus=old.status||'To Read';
 b.format=$('bookFormat').value||'Paperback';
 if(newStatus==='Read'){b.rating=$('bookRating').value?Number($('bookRating').value):null;}else if(oldStatus!=='Read'){b.rating=null;}
 b.status=newStatus;b.startedAt=$('startedAt').value;b.finishedAt=$('finishedAt').value;
 const today=new Date().toLocaleDateString('en-CA');
 if(newStatus==='Reading'&&oldStatus!=='Reading'){b.startedAt=today;b.finishedAt='';}
 if(newStatus==='Read'&&oldStatus!=='Read'){if(!b.startedAt)b.startedAt=today;b.finishedAt=today;}
 if(newStatus==='To Read'&&oldStatus!=='To Read'){b.startedAt='';b.finishedAt='';}
 if(!b.cover&&b.isbn)b.cover=coverUrl(b.isbn);
 books=books.filter(x=>x.id!==b.id);books.push(b);$('editDialog').close();save();
});
$('addBtn').onclick=()=>openForm();$('cancelEdit').onclick=()=>$('editDialog').close();
$('discoverBtn').onclick=()=>{
 const candidates=books.filter(b=>(b.status||'To Read')==='To Read');
 const pool=candidates.length?candidates:books.filter(b=>b.status!=='To Buy');
 if(!pool.length){$('discoverMessage').textContent='Add a few books to your To Read shelf first.';return}
 const pick=pool[Math.floor(Math.random()*pool.length)];
 $('discoverMessage').textContent=candidates.length?'A pick from your To Read shelf':'A surprise from your collection';
 showBookDetails(pick);
};
$('readingStatus').addEventListener('change',()=>{$('ratingField').hidden=$('readingStatus').value!=='Read'});
$('search').oninput=render;$('sort').onchange=render;$('genreFilter').onchange=render;$('shelfFilter').onchange=()=>{activeShelf=$('shelfFilter').value;render()};
document.querySelectorAll('.bottom-nav button').forEach(n=>n.onclick=()=>{currentLibraryView=n.dataset.view;render();window.scrollTo({top:0,behavior:'smooth'})});
const libraryViews=['all','To Read','Reading','Read','To Buy'];
let viewSwipeStart=null,viewSwipeLocked=false;
function finishLibrarySwipe(endX,endY){
 if(!viewSwipeStart)return;
 const dx=endX-viewSwipeStart.x,dy=endY-viewSwipeStart.y;viewSwipeStart=null;viewSwipeLocked=false;
 if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.35)return;
 const index=libraryViews.indexOf(currentLibraryView),next=Math.max(0,Math.min(libraryViews.length-1,index+(dx<0?1:-1)));
 if(next!==index){currentLibraryView=libraryViews[next];$('search').value='';$('genreFilter').value='all';render();window.scrollTo({top:0,behavior:'smooth'});}
}
document.addEventListener('touchstart',e=>{
 if(e.touches.length!==1)return;const target=e.target;
 if(target.closest('button,a,input,select,textarea,dialog,.bottom-nav,#quickActions')){viewSwipeStart=null;return;}
 viewSwipeStart={x:e.touches[0].clientX,y:e.touches[0].clientY};
},{passive:true,capture:true});
document.addEventListener('touchend',e=>{if(!viewSwipeStart||!e.changedTouches.length)return;finishLibrarySwipe(e.changedTouches[0].clientX,e.changedTouches[0].clientY);},{passive:true,capture:true});
document.addEventListener('touchcancel',()=>{viewSwipeStart=null;viewSwipeLocked=false;},{passive:true,capture:true});

$('viewBtn').onclick=()=>{view=view==='grid'?'list':'grid';$('viewBtn').textContent=view==='grid'?'☷ List view':'▦ Grid view';render()};
function showBookDetails(b){
 const searchTerms=[b.title,b.author].filter(Boolean).join(' ')||b.isbn||'',q=encodeURIComponent(b.isbn||searchTerms);
 const shelfInfo=parseShelfNames(b.shelves).length?`<p><strong>Custom shelves:</strong> ${parseShelfNames(b.shelves).map(esc).join(' · ')}</p>`:'';
 const priceLinks=(b.status||'To Read')==='To Buy'?`<div class="field"><strong>Find this book online</strong><p class="note">Search these shops for current listings and prices. Prices and postage are checked on the shop websites.</p><div class="toolbar"><a class="filebtn" href="https://www.amazon.co.uk/s?k=${q}" target="_blank" rel="noopener">Amazon</a><a class="filebtn" href="https://www.abebooks.co.uk/servlet/SearchResults?kn=${encodeURIComponent(searchTerms||b.isbn||'')}" target="_blank" rel="noopener">AbeBooks</a><a class="filebtn" href="https://www.worldofbooks.com/en-gb/search?q=${q}" target="_blank" rel="noopener">World of Books</a></div></div>`:'';
 $('detailContent').innerHTML=`<h2>${esc(b.title)}</h2><p><strong>${esc(b.author||'Author unknown')}</strong></p><p><strong>Reading status:</strong> ${esc(b.status||'To Read')}</p><p><strong>Format:</strong> ${esc(b.format||'Paperback')}</p>${b.status==='Read'&&b.rating?`<p><strong>Your rating:</strong> <span class="rating-stars">${'★'.repeat(safeRating(b.rating))}${'☆'.repeat(5-safeRating(b.rating))}</span></p>`:''}${b.startedAt?`<p><strong>Started:</strong> ${esc(b.startedAt)}</p>`:''}${b.finishedAt?`<p><strong>Finished:</strong> ${esc(b.finishedAt)}</p>`:''}${b.description?`<p>${esc(b.description)}</p>`:''}${shelfInfo}${b.seriesName?`<p><strong>Series:</strong> ${esc(b.seriesName)}${b.seriesNumber?' · Book '+esc(b.seriesNumber):''}</p>`:''}<p class="note">${[b.genre,b.year,b.publisher,b.isbn].filter(Boolean).map(esc).join(' · ')}</p>${b.notes?`<p><strong>My notes:</strong><br>${esc(b.notes)}</p>`:''}${priceLinks}<div class="modal-actions"><button class="secondary" id="detailScan">▦ Scan barcode / update details</button><button class="secondary" id="deleteBook">Delete</button><button id="detailEdit">Edit</button><button class="secondary" id="closeDetail">Close</button></div>`;
 $('detailDialog').showModal();$('closeDetail').onclick=()=>$('detailDialog').close();
 $('detailEdit').onclick=()=>{$('detailDialog').close();openForm(b)};
 $('detailScan').onclick=()=>{updatingBookId=b.id;$('detailDialog').close();startScanner()};
 $('deleteBook').onclick=()=>{lastDeletedBook={...b};books=books.filter(x=>x.id!==b.id);$('detailDialog').close();save();showUndoToast()};
}
function showUndoToast(){
 const toast=$('undoToast');toast.classList.add('open');$('undoMessage').textContent='Book deleted';
 if(undoTimer)clearTimeout(undoTimer);undoTimer=setTimeout(()=>{toast.classList.remove('open');lastDeletedBook=null},8000);
}
$('undoDelete').onclick=()=>{if(!lastDeletedBook)return;books.push(lastDeletedBook);lastDeletedBook=null;if(undoTimer)clearTimeout(undoTimer);$('undoToast').classList.remove('open');save()};
function closeQuickActions(){$('quickActions').classList.remove('open');pressedCard=null}
function showQuickActions(book,x,y){
 pressedCard=book;const menu=$('quickActions');
 menu.style.left=Math.max(8,Math.min(x,window.innerWidth-205))+'px';
 menu.style.top=Math.max(8,Math.min(y,window.innerHeight-165))+'px';menu.classList.add('open');
}
function quickSetStatus(status){
 if(!pressedCard)return;const b=books.find(x=>x.id===pressedCard.id);if(!b){closeQuickActions();return}
 const oldStatus=b.status||'To Read',today=new Date().toLocaleDateString('en-CA');b.status=status;
 if(status==='Reading'&&oldStatus!=='Reading'){b.startedAt=today;b.finishedAt=''}
 if(status==='Read'&&oldStatus!=='Read'){if(!b.startedAt)b.startedAt=today;b.finishedAt=today}
 closeQuickActions();save();
}
$('quickRead').onclick=()=>quickSetStatus('Read');$('quickReading').onclick=()=>quickSetStatus('Reading');
$('quickEdit').onclick=()=>{const b=pressedCard;closeQuickActions();if(b)openForm(b)};
document.addEventListener('click',e=>{if(!$('quickActions').contains(e.target))closeQuickActions()});
let detailTouchStartY=0,detailTouchStartX=0;
$('detailContent').addEventListener('touchstart',e=>{if(e.touches.length===1){detailTouchStartY=e.touches[0].clientY;detailTouchStartX=e.touches[0].clientX}},{passive:true});
$('detailContent').addEventListener('touchend',e=>{if(!e.changedTouches.length)return;const dy=e.changedTouches[0].clientY-detailTouchStartY,dx=e.changedTouches[0].clientX-detailTouchStartX;if(dy>95&&Math.abs(dx)<70&&$('detailContent').scrollTop<=0)$('detailDialog').close();},{passive:true});
$('detailDialog').addEventListener('click',e=>{if(e.target===$('detailDialog'))$('detailDialog').close()});
$('detailDialog').addEventListener('cancel',()=>{$('detailDialog').close()});

$('books').addEventListener('contextmenu',e=>{if(e.target.closest('.book'))e.preventDefault()});
$('books').addEventListener('pointerdown',e=>{
 const card=e.target.closest('.book');if(!card||e.target.closest('a,button'))return;
 longPressTriggered=false;clearTimeout(longPressTimer);const book=books.find(x=>x.id===card.dataset.bookId);if(!book)return;
 longPressTimer=setTimeout(()=>{longPressTriggered=true;showQuickActions(book,e.clientX,e.clientY)},550);
});
['pointerup','pointercancel','pointerleave'].forEach(type=>$('books').addEventListener(type,()=>clearTimeout(longPressTimer)));
$('books').addEventListener('click',e=>{
 if(longPressTriggered){longPressTriggered=false;e.preventDefault();return}if(e.target.closest('a,button'))return;
 const card=e.target.closest('.book');if(!card)return;const b=books.find(x=>x.id===card.dataset.bookId);if(b)showBookDetails(b);
});
$('books').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const card=e.target.closest('.book');if(!card)return;e.preventDefault();const b=books.find(x=>x.id===card.dataset.bookId);if(b)showBookDetails(b)});

// Google Books metadata first, Open Library metadata second. Cover database is tried by ISBN as a fallback.
async function lookup(isbn){
 isbn=String(isbn||'').replace(/[^0-9Xx]/g,'').toUpperCase();
 if(!isbn){$('scanStatus').textContent='Enter an ISBN first.';return}
 $('isbnManual').value=isbn;$('scanStatus').textContent='Looking up book details…';let found=null;
 try{
  const r=await fetch('https://www.googleapis.com/books/v1/volumes?q=isbn:'+encodeURIComponent(isbn));
  if(r.ok){const info=(await r.json()).items?.[0]?.volumeInfo;if(info)found={title:info.title||'',author:(info.authors||[]).join(', '),description:info.description||'',genre:(info.categories||[]).join(', '),year:(info.publishedDate||'').slice(0,4),publisher:info.publisher||'',isbn,cover:(info.imageLinks?.thumbnail||info.imageLinks?.smallThumbnail||'').replace('http:','https:')}}
 }catch(err){console.warn('Google Books lookup failed:',err)}
 if(!found){
  try{
   const url='https://openlibrary.org/api/books?bibkeys=ISBN:'+encodeURIComponent(isbn)+'&format=json&jscmd=data',r=await fetch(url);
   if(r.ok){const item=(await r.json())['ISBN:'+isbn];if(item)found={title:item.title||'',author:(item.authors||[]).map(a=>a.name).filter(Boolean).join(', '),description:typeof item.notes==='string'?item.notes:(item.notes?.value||''),genre:(item.subjects||[]).slice(0,3).map(s=>s.name||s).join(', '),year:(item.publish_date||'').slice(-4),publisher:(item.publishers||[]).map(p=>p.name).filter(Boolean).join(', '),isbn,cover:item.cover?.large||item.cover?.medium||item.cover?.small||''}}
  }catch(err){console.warn('Open Library lookup failed:',err)}
 }
 stopScanner();$('scanDialog').close();
 if(updatingBookId){
  const existing=books.find(b=>b.id===updatingBookId);updatingBookId=null;
  if(!existing){$('scanStatus').textContent='That book is no longer in your library.';return}
  existing.isbn=isbn;
  if(found){
   if(!existing.cover&&found.cover)existing.cover=found.cover;
   else if(!existing.cover)existing.cover=coverUrl(isbn);
   ['description','genre','year','publisher'].forEach(key=>{if(!existing[key]&&found[key])existing[key]=found[key]});
   if(!existing.title&&found.title)existing.title=found.title;
   if(!existing.author&&found.author)existing.author=found.author;
   save();showBookDetails(existing);
   alert('Book details updated. Your reading status, dates, ratings, shelves and notes have been kept.');
  }else{
   if(!existing.cover)existing.cover=coverUrl(isbn);
   save();showBookDetails(existing);
   alert('The ISBN has been saved. Automatic details were not found, but the app will try the cover database using that ISBN.');
  }
  return;
 }
 if(found&&found.title){if(!found.cover)found.cover=coverUrl(isbn);openForm(found);return}
 openForm({isbn,cover:coverUrl(isbn)});
 alert('No automatic book details were found. The ISBN has been kept. You can enter the title and save it; the app will still try to show a cover using the ISBN.');
}
async function startScanner(){
 $('scanDialog').showModal();$('scanStatus').textContent='Starting camera…';
 if(!('BarcodeDetector'in window)){$('scanStatus').textContent='Live barcode scanning is not supported by this browser. Enter the ISBN below instead.';return}
 try{
  const formats=await BarcodeDetector.getSupportedFormats(),supported=formats.filter(f=>['ean_13','ean_8','upc_a','upc_e'].includes(f));
  if(!supported.length)throw Error('No compatible barcode formats');
  detector=new BarcodeDetector({formats:supported});stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  $('scanner').srcObject=stream;await $('scanner').play();scanActive=true;$('scanStatus').textContent='Point the camera at the barcode on the back of the book.';scanFrame();
 }catch(e){$('scanStatus').textContent='Camera unavailable. Check camera permission and make sure this app is opened from HTTPS. You can enter the ISBN below.'}
}
async function scanFrame(){
 if(!scanActive||!detector)return;
 try{const codes=await detector.detect($('scanner'));if(codes.length){const code=codes[0].rawValue;scanActive=false;stopTracksOnly();$('isbnManual').value=code;lookup(code);return}}catch(e){}
 requestAnimationFrame(scanFrame);
}
function stopTracksOnly(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}}
function stopScanner(){scanActive=false;stopTracksOnly();$('scanner').srcObject=null}
$('scanBtn').onclick=startScanner;$('closeScan').onclick=()=>{stopScanner();$('scanDialog').close()};
$('lookupManual').onclick=()=>lookup($('isbnManual').value);$('scanDialog').addEventListener('close',stopScanner);
$('isbnManual').addEventListener('keydown',e=>{if(e.key==='Enter')lookup(e.target.value)});

$('backupBtn').onclick=async()=>{
 if(storageProblem){alert('Your library could not be read safely. Backup is paused to protect your data.');return}
 if(!books.length){alert('There are no books currently loaded to back up. Your saved data has not been changed.');return}
 const payload=JSON.stringify(books,null,2),fileName='my-book-catalogue-backup.json';
 try{
  if(navigator.share&&navigator.canShare){const file=new File([payload],fileName,{type:'application/json'});if(navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'My book catalogue backup',text:'Backup of my book catalogue'});return}}
 }catch(e){if(e.name==='AbortError')return;console.warn('Sharing was unavailable; trying download instead.',e)}
 try{
  const blob=new Blob([payload],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=fileName;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  $('dataNotice').hidden=false;$('dataNotice').textContent='Your backup export has been started. Check your phone Downloads folder for my-book-catalogue-backup.json.';
 }catch(e){alert('Backup could not be started. Your books have not been changed. Please try again in Chrome.')}
};
$('restoreFile').onchange=async()=>{
 try{
  const f=$('restoreFile').files[0];if(!f)return;const data=JSON.parse(await f.text());if(!Array.isArray(data))throw Error();
  const map=new Map(books.map(b=>[b.id,b]));data.forEach(b=>{if(b.title){const id=b.id||crypto.randomUUID();map.set(id,{...b,id,status:b.status||'To Read',startedAt:b.startedAt||'',finishedAt:b.finishedAt||''})}});
  books=[...map.values()];save();alert('Backup restored.');
 }catch(e){alert('That backup file could not be read.')}
 $('restoreFile').value='';
};

// Keep dialogs within the visible screen when the Android keyboard appears.
// The form heading and action bar remain fixed; only the fields area scrolls.
function fitDialogToVisibleScreen(){
 const viewport=window.visualViewport;
 const h=viewport?viewport.height:window.innerHeight;
 const offset=viewport?viewport.offsetTop:0;
 document.documentElement.style.setProperty('--vvh',h+'px');
 const openDialog=document.querySelector('dialog[open]');
 if(!openDialog)return;
 openDialog.style.maxHeight=Math.max(180,h-12)+'px';
 openDialog.style.top=Math.max(6,offset+6)+'px';
 openDialog.style.left='50%';
 openDialog.style.transform='translateX(-50%)';
 openDialog.style.margin='0';
 const modal=openDialog.querySelector('.modal');
 if(modal)modal.style.maxHeight=Math.max(160,h-12)+'px';
}
if(window.visualViewport){
 window.visualViewport.addEventListener('resize',fitDialogToVisibleScreen);
 window.visualViewport.addEventListener('scroll',fitDialogToVisibleScreen);
}
window.addEventListener('resize',fitDialogToVisibleScreen);
document.addEventListener('focusin',e=>{
 if(e.target.matches('input,textarea,select')){
  fitDialogToVisibleScreen();
  setTimeout(()=>{
   const field=e.target,body=field.closest('.modal-body');
   if(!body){field.scrollIntoView({block:'nearest',behavior:'smooth'});return}
   const fieldRect=field.getBoundingClientRect(),bodyRect=body.getBoundingClientRect();
   if(fieldRect.bottom>bodyRect.bottom)body.scrollBy({top:fieldRect.bottom-bodyRect.bottom+18,behavior:'smooth'});
   else if(fieldRect.top<bodyRect.top)body.scrollBy({top:fieldRect.top-bodyRect.top-18,behavior:'smooth'});
  },220);
 }
});
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>{
 d.style.maxHeight='';d.style.top='';d.style.left='';d.style.transform='';d.style.margin='';
 const m=d.querySelector('.modal');if(m)m.style.maxHeight='';
}));
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});



render();
