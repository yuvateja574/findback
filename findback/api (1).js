export async function api(path,method='GET',body){
  let res;
  try{
    const headers={'X-FindBack-Request':'1'};
    if(body!==undefined&&!(body instanceof FormData))headers['Content-Type']='application/json';
    res=await fetch('/api/'+path,{method,headers,...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)})});
  }catch{throw new Error('Cannot reach the FindBack API. Start the backend terminal.');}
  const data=await res.json().catch(()=>null);
  if(!res.ok)throw new Error(data?.message||'Could not load records. Check the backend terminal.');
  return data;
}
