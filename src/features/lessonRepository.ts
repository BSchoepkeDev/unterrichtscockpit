import {db,type Database} from '../database';
import {planSchema,type Attachment,type LessonItem,type LessonPlan} from '../models';
export const isActivePlan=(plan:LessonPlan)=>plan.active!==false;

function nextUpdatedAt(previous:string):string {
 return new Date(Math.max(Date.now(),Date.parse(previous)+1)).toISOString();
}

export async function setPlanActive(id:string,active:boolean,database:Database=db):Promise<void>{
 await database.transaction('rw',database.plans,async()=>{
  const plan=await database.plans.get(id);
  if(!plan)throw new Error('Der Unterrichtsplan wurde nicht gefunden.');
  if(isActivePlan(plan)===active)return;
  await database.plans.put(planSchema.parse({...plan,active,updatedAt:nextUpdatedAt(plan.updatedAt)}));
 });
}

export type SortOrder='updated'|'created'|'title'|'duration';
export interface LibraryFilters{query:string;subject:string;sort:SortOrder}
export const emptyItem=(planId:string,order:number):LessonItem=>({id:crypto.randomUUID(),planId,order,title:'Neuer Unterrichtspunkt',phase:'',summary:'',description:'',assignment:'',materials:'',teacherActivity:'',studentActivity:'',teacherNotes:'',socialForm:'',method:'',notes:'',other:''});
export function newPlan():LessonPlan{const now=new Date().toISOString();return{id:crypto.randomUUID(),title:'Neuer Unterrichtsplan',tags:[],notes:'',attachmentIds:[],items:[],createdAt:now,updatedAt:now};}
export function normalizePlan(plan:LessonPlan):LessonPlan{return{...plan,title:plan.title.trim(),tags:plan.tags.map(t=>t.trim()).filter(Boolean),items:plan.items.map((item,index)=>({...item,order:index,title:item.title.trim()}))};}
export function duplicatePlan(plan:LessonPlan):LessonPlan{const now=new Date().toISOString(),id=crypto.randomUUID();return planSchema.parse({...structuredClone(plan),id,title:`${plan.title} (Kopie)`,createdAt:now,updatedAt:now,attachmentIds:[],items:plan.items.map((item,index)=>({...structuredClone(item),id:crypto.randomUUID(),planId:id,order:index}))});}
export function filterPlans(plans:LessonPlan[],filters:LibraryFilters):LessonPlan[]{const q=filters.query.trim().toLocaleLowerCase('de');return plans.filter(p=>(!filters.subject||p.subject===filters.subject)&&(!q||[p.title,p.subject,p.topic,p.group,p.grade,p.notes,...p.tags,...p.items.map(i=>i.title)].some(s=>s?.toLocaleLowerCase('de').includes(q)))).sort((a,b)=>filters.sort==='title'?a.title.localeCompare(b.title,'de'):filters.sort==='duration'?(b.durationSeconds??-1)-(a.durationSeconds??-1):filters.sort==='created'?b.createdAt.localeCompare(a.createdAt):b.updatedAt.localeCompare(a.updatedAt));}
export function moveItem(items:LessonItem[],from:number,to:number):LessonItem[]{if(from<0||from>=items.length||to<0||to>=items.length)return items;const result=items.slice();result.splice(to,0,...result.splice(from,1));return result.map((i,order)=>({...i,order}));}
export async function createLessonPlan(plan:LessonPlan,database:Database=db):Promise<void>{const valid=planSchema.parse(normalizePlan(plan));await database.transaction('rw',database.plans,async()=>{if(await database.plans.get(valid.id))throw new Error('Der Unterrichtsplan existiert bereits.');await database.plans.add(valid);});}
export async function createImportedLessonPlan(plan:LessonPlan,attachment:Attachment|undefined,database:Database=db):Promise<void>{const valid=planSchema.parse(normalizePlan(plan));await database.transaction('rw',database.plans,database.attachments,async()=>{if(await database.plans.get(valid.id))throw new Error('Der Unterrichtsplan existiert bereits.');if(attachment){if(!valid.attachmentIds.includes(attachment.id))throw new Error('Der Originalanhang ist nicht mit dem Unterrichtsplan verknüpft.');await database.attachments.add(attachment);}await database.plans.add(valid);});}
export async function updateLessonPlan(plan:LessonPlan,originalUpdatedAt:string,database:Database=db):Promise<void>{const updatedAt=nextUpdatedAt(originalUpdatedAt);const valid=planSchema.parse({...normalizePlan(plan),updatedAt});await database.transaction('rw',database.plans,database.notes,async()=>{const existing=await database.plans.get(valid.id);if(!existing)throw new Error('Der Unterrichtsplan wurde bereits gelöscht.');if(existing.updatedAt!==originalUpdatedAt)throw new Error('Der Unterrichtsplan wurde zwischenzeitlich anderswo geändert. Bitte neu öffnen.');await database.plans.put({...valid,createdAt:existing.createdAt});const validItemIds=new Set(valid.items.map(item=>item.id));for(const note of await database.notes.where('ownerId').equals(valid.id).toArray())if(note.ownerType==='plan'&&note.itemId&&!validItemIds.has(note.itemId)){const {itemId:_,...planNote}=note;await database.notes.put(planNote);}});}
export async function cloneLessonPlan(id:string,database:Database=db):Promise<string>{return database.transaction('rw',database.plans,async()=>{const source=await database.plans.get(id);if(!source)throw new Error('Der Unterrichtsplan wurde nicht gefunden.');const copy=duplicatePlan(source);await database.plans.add(copy);return copy.id;});}
export async function removeLessonPlan(id:string,database:Database=db):Promise<void>{await database.transaction('rw',database.plans,database.notes,async()=>{if(!await database.plans.get(id))throw new Error('Der Unterrichtsplan wurde nicht gefunden.');await database.plans.delete(id);await database.notes.where('ownerId').equals(id).filter(n=>n.ownerType==='plan').delete();});}
