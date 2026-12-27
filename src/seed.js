// Sample photographs shipped with the site. Shared by the browser and the server.
export const categories=['Everyday Moments','People & Relationships','Adventures','Travel Diaries','Celebrations','Special Memories','Unforgettable Experiences'];
const entries=[
['The quiet lake','Travel Diaries','Dolomites, Italy','June 2024'],
['An open road','Adventures','California, USA','May 2024'],
['Together, always','People & Relationships','Portrait study','April 2024'],
['Above the clouds','Adventures','Alpine range','March 2024'],
['A slower afternoon','Travel Diaries','Lake Como, Italy','June 2024'],
['Flowers on Sunday','Everyday Moments','At home','February 2024'],
['Blue coast','Travel Diaries','Aegean coast','September 2023'],
['After the light','Unforgettable Experiences','High mountains','January 2024'],
['The good company','People & Relationships','Summer gathering','August 2023'],
['Golden fields','Everyday Moments','Countryside','October 2023'],
['A passing portrait','Special Memories','Portrait study','July 2023'],
['Somewhere out there','Adventures','Desert road','May 2023'],
['Into the green','Unforgettable Experiences','Mountain trail','April 2023'],
['An afternoon away','Celebrations','City streets','March 2023'],
['A wild encounter','Special Memories','Nature reserve','February 2023']];
export const initial=entries.map(([title,category,place,date],i)=>({id:i+1,src:'/photos/'+(i+1)+'.jpg',title,category,place,date,description:place}));
