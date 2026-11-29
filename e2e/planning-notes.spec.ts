import {expect,test} from '@playwright/test';
import {createTestPlan} from './helpers';

test('inaktive Planungen bleiben in der Bibliothek und lassen sich wieder ins Cockpit holen',async({page})=>{
 await page.goto('./');
 await createTestPlan(page);
 const plan=page.getByRole('article').filter({hasText:'Testplan: Brüche'});
 const status=plan.getByRole('button',{name:/^(Aktiv|Inaktiv)$/});
 await expect(status).toHaveText('Aktiv');
 await plan.getByRole('button',{name:'Cockpit öffnen'}).click();
 await page.getByRole('checkbox',{name:'Erledigt: Impuls (1)'}).check();

 await page.getByRole('link',{name:'Bibliothek'}).click();
 await status.click();
 await expect(status).toHaveText('Inaktiv');
 await expect(plan.getByRole('button',{name:'Cockpit öffnen'})).toHaveCount(0);
 await page.reload();
 await expect(status).toHaveAttribute('aria-pressed','false');

 await page.getByRole('link',{name:'Unterrichtscockpit'}).click();
 await expect(page.getByRole('combobox',{name:'Unterrichtsplan',exact:true})).toBeDisabled();
 await expect(page.getByRole('option',{name:'Testplan: Brüche'})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Testplan: Brüche'})).toHaveCount(0);
 await expect(page.getByLabel('Offene Durchführung')).toHaveCount(0);

 await page.getByRole('link',{name:'Bibliothek'}).click();
 await status.click();
 await expect(status).toHaveText('Aktiv');
 await page.getByRole('link',{name:'Unterrichtscockpit'}).click();
 await expect(page.getByRole('option',{name:'Testplan: Brüche'})).toHaveCount(1);
 await expect(page.getByRole('checkbox',{name:'Erledigt: Impuls (1)'})).toBeChecked();
});

test('Menü-Notizen sind offline verfügbar und behalten ihren Erstellungszeitpunkt',async({page,context})=>{
 await page.goto('./');
 await page.getByRole('link',{name:'Notizen',exact:true}).click();
 await context.setOffline(true);
 await page.getByLabel('Neue Notiz').fill('Material für die nächste Stunde mitbringen');
 await page.getByLabel('Klasse (optional)').fill('7b');
 await page.getByLabel('Fach (optional)').fill('Mathematik');
 await page.getByRole('button',{name:'Notiz speichern'}).click();
 const note=page.getByRole('listitem').filter({hasText:'Material für die nächste Stunde mitbringen'});
 await expect(note).toContainText('Klasse 7b · Mathematik');
 const time=await note.locator('time').getAttribute('datetime');
 expect(Date.parse(time??'')).toBeGreaterThan(0);
 await expect(note.locator('time')).toHaveText(/\d{2}:\d{2}/);

 await context.setOffline(false);
 await page.reload();
 await note.getByRole('button',{name:'Bearbeiten'}).click();
 await page.getByLabel('Fach (optional)').fill('Physik');
 await page.getByRole('button',{name:'Änderung speichern'}).click();
 await expect(note).toContainText('Klasse 7b · Physik');
 await expect(note.locator('time')).toHaveAttribute('datetime',time!);

 page.once('dialog',dialog=>dialog.accept());
 await note.getByRole('button',{name:'Löschen'}).click();
 await expect(note).toHaveCount(0);
});
