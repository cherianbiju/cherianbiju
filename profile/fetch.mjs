import { mkdir, writeFile } from 'node:fs/promises';
import config from './config.json' with { type: 'json' };

const token = process.env.GITHUB_TOKEN;
if (!token) {
  if (process.env.CI) throw new Error('GITHUB_TOKEN is required to fetch live profile data in CI.');
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch.');
  process.exit(0);
}
const query = `query($login:String!){ user(login:$login){ name login followers{totalCount} contributionsCollection{ contributionCalendar{totalContributions weeks{contributionDays{date contributionCount color}}} } repositories(first:100,ownerAffiliations:OWNER, orderBy:{field:UPDATED_AT,direction:DESC}){totalCount nodes{name url description stargazerCount primaryLanguage{name color} languages(first:20,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}} defaultBranchRef{target{... on Commit{history(first:100){totalCount}}}} issues(states:OPEN){totalCount} pullRequests(states:OPEN){totalCount}}} } }`;
const response = await fetch('https://api.github.com/graphql', {method:'POST', headers:{authorization:`Bearer ${token}`, 'content-type':'application/json'}, body:JSON.stringify({query,variables:{login:config.username}})});
if (!response.ok) throw new Error(`GitHub GraphQL returned ${response.status}: ${await response.text()}`);
const body = await response.json();
if (body.errors) throw new Error(body.errors.map(e=>e.message).join('; '));
const u=body.data.user, repos=u.repositories.nodes;
const commits=repos.reduce((n,r)=>n+(r.defaultBranchRef?.target?.history?.totalCount||0),0);
const stars=repos.reduce((n,r)=>n+r.stargazerCount,0);
const issues=repos.reduce((n,r)=>n+r.issues.totalCount,0), prs=repos.reduce((n,r)=>n+r.pullRequests.totalCount,0);
const langMap={};
for(const r of repos) for(const e of r.languages.edges){const l=e.node.name;langMap[l]=(langMap[l]||0)+e.size;}
const sum=Object.values(langMap).reduce((a,b)=>a+b,0)||1;
const languages=Object.entries(langMap).map(([name,size])=>({name,size,percent:size/sum*100,color:repos.flatMap(r=>r.languages.edges).find(e=>e.node.name===name)?.node.color||'#888888'})).sort((a,b)=>b.size-a.size);
const days=u.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays);
const streaks=[];let run=[];for(const d of days){if(d.contributionCount>0)run.push(d);else{if(run.length)streaks.push(run);run=[];}}if(run.length)streaks.push(run);
const longest=streaks.sort((a,b)=>b.length-a.length)[0]||[];
const current=[...days].reverse().findIndex(d=>d.contributionCount===0);const currentStreak=current<0?days.length:current;
const data={sample:false, fetchedAt:new Date().toISOString(), username:u.login, name:u.name, followers:u.followers.totalCount, stats:{commits,pullRequests:prs,issues,stars,repositories:u.repositories.totalCount}, calendar:{total:u.contributionsCollection.contributionCalendar.totalContributions,days}, streak:{current:currentStreak,longest:longest.length,longestStart:longest[0]?.date||null,longestEnd:longest.at(-1)?.date||null}, languages, repos:repos.map(r=>({name:r.name,url:r.url,description:r.description,stars:r.stargazerCount,language:r.primaryLanguage?.name||'—',color:r.primaryLanguage?.color||'#888888'}))};
await mkdir('profile/data',{recursive:true});await writeFile('profile/data/github.json',JSON.stringify(data,null,2)+'\n');
console.log(`Saved public GitHub data for ${u.login}.`);
