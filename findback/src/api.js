export async function api(path,method='GET',body){
  let res;
  try{
    res=await fetch('/api/'+path,{method,...(body instanceof FormData?{body}:body!==undefined?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  }catch{throw new Error('Cannot reach the FindBack API. Start the backend terminal.');}
  const data=await res.json().catch(()=>null);
  if(!res.ok)throw new Error(data?.message||'Could not load records. Check the backend terminal.');
  return data;
}
