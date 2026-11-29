import {useRef,useState,type FormEvent} from 'react';
import {useLiveQuery} from 'dexie-react-hooks';
import {db} from '../database';
import type {GeneralNote,LessonPlan} from '../models';
import {deleteGeneralNote,saveGeneralNote} from './noteRepository';

const emptyDraft={text:'',group:'',subject:''};
const noteDate=new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short'});

export function GeneralNotesView({plans}:{plans:LessonPlan[]}){
 const notes=useLiveQuery(()=>db.generalNotes.orderBy('createdAt').reverse().toArray(),[]);
 const textField=useRef<HTMLTextAreaElement>(null);
 const [draft,setDraft]=useState(emptyDraft);
 const [editing,setEditing]=useState<string>();
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const options=(field:'group'|'subject')=>[...new Set([...plans,...(notes??[])].flatMap(row=>row[field]?.trim()||[]))]
  .sort((a,b)=>a.localeCompare(b,'de'));

 function resetForm(){
  setEditing(undefined);
  setDraft(emptyDraft);
 }
 function edit(note:GeneralNote){
  setEditing(note.id);
  setDraft({text:note.text,group:note.group??'',subject:note.subject??''});
  setError('');
  setMessage('');
  textField.current?.focus();
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  setBusy(true);
  setMessage('');
  setError('');
  try{
   await saveGeneralNote(draft,editing);
   resetForm();
   setMessage('Notiz gespeichert.');
  }catch(e){
   setError(e instanceof Error?e.message:'Die Notiz konnte nicht gespeichert werden.');
  }finally{
   setBusy(false);
  }
 }
 async function remove(note:GeneralNote){
  if(!window.confirm('Diese Notiz dauerhaft löschen?'))return;
  setBusy(true);
  setMessage('');
  setError('');
  try{
   await deleteGeneralNote(note.id);
   if(editing===note.id)resetForm();
   setMessage('Notiz gelöscht.');
  }catch{
   setError('Die Notiz konnte nicht gelöscht werden.');
  }finally{
   setBusy(false);
  }
 }

 return <>
  <form onSubmit={event=>void submit(event)}>
   <div className="form-grid">
    <label className="wide">{editing?'Notiz bearbeiten':'Neue Notiz'}
     <textarea ref={textField} rows={4} required disabled={busy} value={draft.text}
      onChange={event=>setDraft({...draft,text:event.target.value})}/>
    </label>
    <label>Klasse (optional)
     <input list="note-groups" disabled={busy} value={draft.group}
      onChange={event=>setDraft({...draft,group:event.target.value})}/>
    </label>
    <label>Fach (optional)
     <input list="note-subjects" disabled={busy} value={draft.subject}
      onChange={event=>setDraft({...draft,subject:event.target.value})}/>
    </label>
    <datalist id="note-groups">{options('group').map(group=><option key={group} value={group}/>)}</datalist>
    <datalist id="note-subjects">{options('subject').map(subject=><option key={subject} value={subject}/>)}</datalist>
   </div>
   <div className="note-controls">
    <button type="submit" className="primary" disabled={busy||!draft.text.trim()}>{editing?'Änderung speichern':'Notiz speichern'}</button>
    {editing&&<button type="button" disabled={busy} onClick={resetForm}>Abbrechen</button>}
   </div>
  </form>
  {message&&<p role="status">{message}</p>}
  {error&&<p role="alert" className="error">{error}</p>}
  {notes?.length===0&&<p>Noch keine Notizen gespeichert.</p>}
  {!!notes?.length&&<ul className="note-list" aria-label="Gespeicherte Notizen">
   {notes.map(note=><li key={note.id}>
    <div>
     <small><time dateTime={note.createdAt}>{noteDate.format(new Date(note.createdAt))}</time>{note.group&&` · Klasse ${note.group}`}{note.subject&&` · ${note.subject}`}</small>
     <p>{note.text}</p>
    </div>
    <div className="note-controls">
     <button type="button" disabled={busy} onClick={()=>edit(note)}>Bearbeiten</button>
     <button type="button" className="danger" disabled={busy} onClick={()=>void remove(note)}>Löschen</button>
    </div>
   </li>)}
  </ul>}
 </>;
}
