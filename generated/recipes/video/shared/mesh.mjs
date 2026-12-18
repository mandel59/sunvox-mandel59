// Parametric surfaces share the instance layout with flat, indexed geometry.
const {PI}=Math;
export function mesh(gl,shape,cols,rows,capacity){
  const vertices=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const a=2*PI*i/cols,b=PI*(j/rows-.5),v=shape(a,b);
    const y=Math.min(PI/2-.002,Math.max(-PI/2+.002,b));
    const u=shape(a+.001,y),w=shape(a-.001,y),s=shape(a,y+.001),t=shape(a,y-.001);
    const [ax,ay,az]=u.map((x,k)=>x-w[k]),[bx,by,bz]=s.map((x,k)=>x-t[k]);
    const normal=[ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx];
    const len=Math.hypot(...normal);
    vertices.push(...v,...normal.map(x=>x/len));
    if(i<cols&&j<rows){
      const k=j*(cols+1)+i;
      indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
  }
  return batch(gl,vertices,indices,capacity);
}

export function batch(gl,vertices,indices,capacity){
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const elements=gl.createBuffer(), positions=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,positions);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
  }
  const buffer=gl.createBuffer(),data=new Float32Array(24*capacity);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(let i=2;i<8;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,96,(i-2)*16);
    gl.vertexAttribDivisor(i,1);
  }
  let count=0,firstLayer=0,tag=0;
  return {
    get populated(){return count>0;},
    dispose(){
      gl.deleteVertexArray(vao);
      for(const b of [positions,elements,buffer])gl.deleteBuffer(b);
    },
    reset(){count=firstLayer=tag=0;},
    // A trailing layer can share the VAO and the upload, yet be omitted
    // from auxiliary passes. Its tag travels with the material number.
    beginLayer(value,reflect=false){firstLayer=reflect?null:count;tag=value;},
    add(matrix,color,mode=0,region){
      if(count>=capacity)throw Error("3D scene instance limit");
      const k=count++*24;
      data.set(matrix instanceof DOMMatrix ? matrix.toFloat32Array() : matrix,k);
      data[k+16]=(color>>16)/255;data[k+17]=(color>>8&255)/255;data[k+18]=(color&255)/255;
      data[k+19]=mode+tag;
      if(region)data.set([region.u,region.v,region.du,region.dv],k+20);
    },
    upload(){
      if(!count)return;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*24);
    },
    draw(firstOnly=false){
      const instances=firstOnly&&tag&&firstLayer!==null?firstLayer:count;
      if(!instances)return;
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,instances);
    }
  };
}
