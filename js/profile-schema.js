const address=['Country','State / Province / Region','City','Postal code'];
const domains='Software engineering|Other engineering|Medicine|Law|Data analysis|Finance|Business operations|Life, Physical, and Social Science|Arts & Design|Language and Audio|Humanities|Miscellaneous'.split('|');
const days='Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const groups={
 Resume:{'Personal info':['Full legal name','Email','Phone number','LinkedIn URL','?I don’t have a LinkedIn'],Resume:['Resume','Summary'],Education:['School','Degree','Start year','End year','Major','GPA'],'Work experience':['Company','Role','Start year','End year','?Present','Country','City','Description'],Projects:['Project Name','Description','Project URL'],Publications:['Publication','Publication URL'],Certifications:['Certification'],Awards:['Award'],Links:['LeetCode','GitHub','CodeChef','Codeforces','Portfolio URL','Other links'],Skills:['Skills','Languages',...'Football (American)|Basketball|Soccer|Cricket|Volleyball|Hockey|Golf|Shopping/Fashion'.split('|').map(x=>'?'+x),'Other hobbies']},
 'Location & work authorization':{'Location of residence':address,'Physical working location':['?Same as my location of residence',...address],'Legal attestation':['Date of birth','?I am legally authorized to work in the stated country','?I confirm my physical working location and will report changes']},
 Availability:{Availability:['Availability to start','Custom start date','Preferred time commitment','Timezone'],'Working hours':days.flatMap(d=>['?'+d,d+' start',d+' end']),'Date-specific hours':['Exception date','?Unavailable','Start time','End time']},
 'Work preferences':{'Domain interests':[...domains,'Other interests'],'Minimum expected compensation':['?Full-time','Minimum annual salary (USD)','?Part-time','Minimum hourly rate (USD)']},
 Communications:{'Communication channels':['?Looking for work','?Email','?Text message (SMS)'],'Opportunity types':['?Full-time opportunities','?Part-time opportunities','?Referral opportunities'],Marketing:['?Academy','?Newsletter','?Announcements','?Other'],General:['?Job opportunities','?Work-related updates','?Unsubscribe from all']},
 Account:{Account:['Avatar','Email']}
};
const repeat=['Education','Work experience','Projects','Publications','Certifications','Awards','Links','Date-specific hours'];
if (typeof module !== 'undefined') module.exports = {groups,repeat};
