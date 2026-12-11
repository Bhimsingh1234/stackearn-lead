import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

let client;
function getClient(){
  const region=process.env.AWS_REGION;
  if(!region) throw new Error("AWS_REGION is missing in .env");
  if(!client) client=new SESv2Client({region});
  return client;
}
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
export async function sendMarketingEmail({to,subject,body,unsubscribeUrl}){
  const from=process.env.SES_FROM_EMAIL;
  if(!from) throw new Error("SES_FROM_EMAIL is missing in .env");
  if(!process.env.AWS_REGION) throw new Error("AWS_REGION is missing in .env");
  const footer=`\n\nYou received this business message because your address was provided for business enquiries. To stop further marketing emails, visit: ${unsubscribeUrl}`;
  const text=`${body}${footer}`;
  const html=`<div style="font-family:Arial,sans-serif;line-height:1.6;white-space:pre-wrap">${escapeHtml(body)}</div><hr><p style="font-size:12px;color:#667085">To stop further marketing emails, <a href="${escapeHtml(unsubscribeUrl)}">unsubscribe here</a>.</p>`;
  const result=await getClient().send(new SendEmailCommand({
    FromEmailAddress:from,
    Destination:{ToAddresses:[to]},
    Content:{Simple:{
      Subject:{Data:subject,Charset:"UTF-8"},
      Body:{Text:{Data:text,Charset:"UTF-8"},Html:{Data:html,Charset:"UTF-8"}}
    }},
    ...(process.env.SES_CONFIGURATION_SET?{ConfigurationSetName:process.env.SES_CONFIGURATION_SET}:{})
  }));
  return result.MessageId;
}
