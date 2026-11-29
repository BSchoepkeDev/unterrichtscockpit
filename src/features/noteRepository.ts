import {db,type Database} from '../database';
import {generalNoteSchema,type GeneralNote,type LessonNote} from '../models';

export type NoteOwner={ownerType:'plan'|'session';ownerId:string;itemId?:string};

export async function saveNote(owner:NoteOwner,text:string,mode:'manual'|'dictated'='manual',noteId?:string,database:Database=db,now=new Date().toISOString()):Promise<LessonNote>{
 const trimmed=text.trim();
 if(!trimmed)throw new Error('Eine leere Notiz kann nicht gespeichert werden.');
 return database.transaction('rw',database.plans,database.sessions,database.notes,async()=>{
  if(owner.ownerType==='plan'){
   const plan=await database.plans.get(owner.ownerId);
   if(!plan)throw new Error('Der Unterrichtsplan wurde nicht gefunden.');
   if(owner.itemId&&!plan.items.some(item=>item.id===owner.itemId))throw new Error('Der Unterrichtspunkt gehört nicht zu diesem Unterrichtsplan.');
  }
  if(owner.ownerType==='session'){
   const session=await database.sessions.get(owner.ownerId);
   if(!session||session.status==='ended')throw new Error('Diese Durchführung ist schreibgeschützt.');
   if(owner.itemId&&!session.executions.some(item=>item.id===owner.itemId))throw new Error('Der Unterrichtspunkt gehört nicht zu dieser Durchführung.');
  }
  const existing=noteId?await database.notes.get(noteId):undefined;
  if(noteId&&(!existing||existing.ownerType!==owner.ownerType||existing.ownerId!==owner.ownerId||existing.itemId!==owner.itemId))throw new Error('Die Notiz gehört nicht zu diesem Bereich.');
  const note:LessonNote={id:existing?.id??crypto.randomUUID(),...owner,text:trimmed,createdAt:existing?.createdAt??now,updatedAt:now,mode};
  await database.notes.put(note);return note;
 });
}

export async function deleteNote(noteId:string,owner:NoteOwner,database:Database=db){
 return database.transaction('rw',database.sessions,database.notes,async()=>{
  const note=await database.notes.get(noteId);
  if(!note||note.ownerType!==owner.ownerType||note.ownerId!==owner.ownerId||note.itemId!==owner.itemId)throw new Error('Die Notiz gehört nicht zu diesem Bereich.');
  if(owner.ownerType==='session'&&(await database.sessions.get(owner.ownerId))?.status==='ended')throw new Error('Diese Durchführung ist schreibgeschützt.');
  await database.notes.delete(noteId);
 });
}

export async function saveGeneralNote(
 draft:Pick<GeneralNote,'text'|'group'|'subject'>,
 id?:string,
 database:Database=db,
 now=new Date().toISOString()
):Promise<GeneralNote>{
 if(!draft.text.trim())throw new Error('Eine leere Notiz kann nicht gespeichert werden.');
 return database.transaction('rw',database.generalNotes,async()=>{
  const existing=id?await database.generalNotes.get(id):undefined;
  if(id&&!existing)throw new Error('Die Notiz wurde nicht gefunden.');
  const note=generalNoteSchema.parse({
   id:existing?.id??crypto.randomUUID(),
   text:draft.text,
   group:draft.group?.trim()||undefined,
   subject:draft.subject?.trim()||undefined,
   createdAt:existing?.createdAt??now,
   updatedAt:now,
  });
  await database.generalNotes.put(note);
  return note;
 });
}

export async function deleteGeneralNote(id:string,database:Database=db){
 await database.generalNotes.delete(id);
}
