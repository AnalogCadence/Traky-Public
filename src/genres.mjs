const scienceFiction=new Set(['scifi','sciencefiction','scififantasy','sciencefictionfantasy']);
export function genreSlug(value){
 const words=String(value||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').match(/[a-z0-9]+/g)||[];
 if(scienceFiction.has(words.join('')))return 'science-fiction';
 return words.join('-');
}
export function genreMatches(item,label){
 const slug=genreSlug(label);
 return !slug||slug==='any-genre'||[...(item.genres||[]),item.genre].some(v=>genreSlug(v)===slug);
}
