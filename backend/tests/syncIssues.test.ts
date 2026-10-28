import test from 'node:test';
import assert from 'node:assert/strict';
import { buildComparison, type SyncPreview, type SyncChoice } from '../services/base44SyncModel.js';
import { previewIssues, syncResolution } from '../../components/admin/syncIssues.js';

test('empty selected NHE plans expose their exact warning and a resolution; deselection clears blocking', () => {
  const preview: SyncPreview = { id: 'preview', expiresAt: '', sourceVersion: '', radar: [], plans: buildComparison(
    [{id: 'custom', name: 'Custom - Ivy II'}],
    [{floor_plan_id: 'target', model_type: 'Custom - Ivy II', interiors: []}]
  ) };
  const [issue] = previewIssues(preview, []);
  assert.equal(issue.plan, 'Custom - Ivy II');
  assert.equal(issue.message, 'No interior galleries or valid model details were returned.');
  assert.equal(issue.blocking, true);
  assert.match(issue.resolution, /Deselect this floor plan/);
  const choices: SyncChoice[] = [{sourceId:'custom',selected:false,create:false,interiors:[]}];
  assert.equal(previewIssues(preview, choices)[0].blocking, false);
});

test('interior issues retain their context while download failures are nonblocking and actionable', () => {
  const preview: SyncPreview = { id:'preview',expiresAt:'',sourceVersion:'',radar:[],plans:[{
    sourceId:'florence',sourceName:'Florence II',status:'Needs Review',selected:true,create:false,warnings:[],interiors:[{
      key:'unnamed',name:'',selected:true,existingPhotos:[],warnings:['Interior name is missing. Enter a name before selecting it.'],
      images:[{key:'photo',index:4,url:'https://example.com/photo.jpg',action:'failed',reason:'',error:'HTTP 404: image download failed.'}]
    }]
  }] };
  const issues=previewIssues(preview,[]);
  assert.equal(issues.length,2);
  assert.equal(issues[0].interior,'Unnamed interior');
  assert.equal(issues[0].blocking,true);
  assert.match(issues[0].resolution,/Enter an interior name/);
  assert.equal(issues[1].message,'Photo 5: HTTP 404: image download failed.');
  assert.equal(issues[1].blocking,false);
  assert.match(issues[1].resolution,/source photo is accessible/);
  const choices: SyncChoice[]=[{sourceId:'florence',selected:true,create:false,interiors:[{key:'unnamed',name:'',selected:false}]}];
  assert(previewIssues(preview,choices).every(issue=>!issue.blocking));
  assert.match(syncResolution('Base44 changed after preview.'),/Fetch a new comparison/);
});
