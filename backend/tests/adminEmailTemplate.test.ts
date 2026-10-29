import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAdminEmail} from '../services/adminEmailTemplate.js';
test('admin emails use branded inline HTML and preserve report paragraphs and attachments',()=>{
 const html=buildAdminEmail({subject:'Buildbase daily report',body:'Added: 4\nUpdated: 2\n\nErrors: none',hasAttachment:true});
 assert.match(html,/Radar · Admin notifications/);assert.match(html,/Added: 4<br>Updated: 2/);assert.match(html,/Detailed report attached/);assert.match(html,/background-color:#ffffff/);
});
test('request and inquiry content is escaped in headings and body without creating active HTML',()=>{
 const html=buildAdminEmail({subject:'<script>bad</script>',body:'<img src=x onerror="bad()">\nA & B'});
 assert(!html.includes('<script>'));assert(!html.includes('<img'));assert.match(html,/&lt;script&gt;/);assert.match(html,/&quot;bad\(\)&quot;/);assert.match(html,/A &amp; B/);assert(!html.includes('Detailed report attached'));
});
