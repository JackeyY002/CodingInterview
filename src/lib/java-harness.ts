import type { Problem } from "./types";

export const LIST_NODE =
  "class ListNode { int val; ListNode next; ListNode() {} ListNode(int v) { val=v; } ListNode(int v,ListNode n) { val=v; next=n; } }";
export const TREE_NODE =
  "class TreeNode { int val; TreeNode left,right; TreeNode() {} TreeNode(int v) { val=v; } TreeNode(int v,TreeNode l,TreeNode r) { val=v; left=l; right=r; } }";

export function javaHarness(problem: Problem, marker: string) {
  return JAVA_TEMPLATE.replace("/* INVOCATION */", problem.invocation).replace(
    "/* MARKER */",
    marker,
  );
}

const JAVA_TEMPLATE = String.raw`
import java.util.*;
import java.io.*;
import java.lang.reflect.Array;
import java.nio.charset.StandardCharsets;
public class Main {
  static Object normalize(Object x) { return x; }
  static Object normalize(ListNode x) { return x==null?new int[0]:x; }
  static Object normalize(TreeNode x) { return x==null?new int[0]:x; }
  static int integer(Object x) { return ((Number)x).intValue(); }
  static String text(Object x) { return (String)x; }
  static int[] ints(Object x) {
    List<?> list=(List<?>)x; int[] a=new int[list.size()];
    for(int i=0;i<a.length;i++) a[i]=integer(list.get(i)); return a;
  }
  static int[][] matrix(Object x) {
    List<?> list=(List<?>)x; int[][] a=new int[list.size()][];
    for(int i=0;i<a.length;i++) a[i]=ints(list.get(i)); return a;
  }
  static char[][] charsMatrix(Object x) {
    List<?> rows=(List<?>)x; char[][] grid=new char[rows.size()][];
    for(int r=0;r<grid.length;r++){
      List<?> row=(List<?>)rows.get(r); grid[r]=new char[row.size()];
      for(int c=0;c<row.size();c++){
        String cell=text(row.get(c));
        if(cell.length()!=1)throw new IllegalArgumentException("Grid cells must be single-character strings");
        grid[r][c]=cell.charAt(0);
      }
    }return grid;
  }
  static ListNode linked(Object x) {
    if(x==null)return null; ListNode dummy=new ListNode(),p=dummy;
    for(int v:ints(x)){p.next=new ListNode(v);p=p.next;} return dummy.next;
  }
  static TreeNode tree(Object x) {
    if(x==null)return null; List<?> a=(List<?>)x;
    if(a.isEmpty()||a.get(0)==null)return null;
    TreeNode root=new TreeNode(integer(a.get(0))); List<TreeNode> q=new ArrayList<>();q.add(root);
    int i=1;for(int j=0;j<q.size()&&i<a.size();j++){
      TreeNode p=q.get(j); Object l=a.get(i++);
      if(l!=null){p.left=new TreeNode(integer(l));q.add(p.left);}
      if(i<a.size()){Object r=a.get(i++);if(r!=null){p.right=new TreeNode(integer(r));q.add(p.right);}}
    }return root;
  }
  static class LimitedOutput extends OutputStream {
    ByteArrayOutputStream bytes=new ByteArrayOutputStream(); boolean exceeded=false;
    public void write(int b){if(bytes.size()>=8192){exceeded=true;throw new IllegalStateException("Output limit exceeded (8 KiB)");}bytes.write(b);}
    public String toString(){return bytes.toString(StandardCharsets.UTF_8);}
  }
  @SuppressWarnings("unchecked") public static void main(String[] args) throws Exception {
    PrintStream protocol=System.out; LimitedOutput captured=new LimitedOutput();
    String raw=new String(System.in.readAllBytes(),StandardCharsets.UTF_8);
    Map<String,Object> result=new LinkedHashMap<>();long started=System.nanoTime();
    try {
      Map<String,Object> in=(Map<String,Object>)new Parser(raw).parse(); Solution s=new Solution();
      System.setOut(new PrintStream(captured,true,StandardCharsets.UTF_8));
      Object answer=normalize(/* INVOCATION */);
      // Serialize within the guarded section, including cyclic/oversized user data.
      String encoded=json(answer); if(encoded.length()>32768)throw new IllegalStateException("Result output limit exceeded");
      result.put("actual",new Parser(encoded).parse());result.put("status",captured.exceeded?"output_limit":"executed");result.put("stderr","");
    } catch(Throwable t) {
      result.put("status",captured.exceeded?"output_limit":"runtime_error");
      String message=t.getClass().getSimpleName()+": "+String.valueOf(t.getMessage());
      result.put("stderr",message.substring(0,Math.min(2000,message.length())));
    } finally { System.setOut(protocol); }
    result.put("stdout",captured.toString());result.put("durationMs",(System.nanoTime()-started)/1000000.0);
    protocol.println("/* MARKER */RESULT"+json(result));
  }
  static String json(Object x){return encode(x,0);}
  static String encode(Object x,int depth){
    if(depth>64)throw new IllegalArgumentException("Result nesting limit exceeded");
    if(x==null)return "null";
    if(x instanceof Boolean||x instanceof Number)return String.valueOf(x);
    if(x instanceof String||x instanceof Character){
      StringBuilder b=new StringBuilder("\"");for(char c:String.valueOf(x).toCharArray())switch(c){
        case '"':b.append("\\\"");break;case '\\':b.append("\\\\");break;
        case '\n':b.append("\\n");break;case '\r':b.append("\\r");break;case '\t':b.append("\\t");break;
        default:if(c<32)b.append(String.format("\\u%04x",(int)c));else b.append(c);
      }return b.append('"').toString();
    }
    if(x instanceof ListNode){List<Object>a=new ArrayList<>();ListNode p=(ListNode)x;Set<ListNode>seen=Collections.newSetFromMap(new IdentityHashMap<>());
      while(p!=null){if(!seen.add(p)||a.size()>=10000)throw new IllegalArgumentException("Cyclic or oversized linked list");a.add(p.val);p=p.next;}return encode(a,depth+1);}
    if(x instanceof TreeNode){List<Object>a=new ArrayList<>();List<TreeNode>q=new ArrayList<>();q.add((TreeNode)x);Set<TreeNode>seen=Collections.newSetFromMap(new IdentityHashMap<>());
      for(int i=0;i<q.size();i++){if(q.size()>20000)throw new IllegalArgumentException("Oversized tree");TreeNode n=q.get(i);if(n==null){a.add(null);continue;}if(!seen.add(n))throw new IllegalArgumentException("Cyclic tree");a.add(n.val);q.add(n.left);q.add(n.right);}
      while(!a.isEmpty()&&a.get(a.size()-1)==null)a.remove(a.size()-1);return encode(a,depth+1);}
    if(x instanceof Map<?,?>){StringJoiner j=new StringJoiner(",","{","}");for(var e:((Map<?,?>)x).entrySet())j.add(encode(String.valueOf(e.getKey()),depth+1)+":"+encode(e.getValue(),depth+1));return j.toString();}
    if(x instanceof Iterable<?>){StringJoiner j=new StringJoiner(",","[","]");int count=0;for(Object v:(Iterable<?>)x){if(++count>10000)throw new IllegalArgumentException("Oversized result");j.add(encode(v,depth+1));}return j.toString();}
    if(x.getClass().isArray()){int n=Array.getLength(x);if(n>10000)throw new IllegalArgumentException("Oversized result");StringJoiner j=new StringJoiner(",","[","]");for(int i=0;i<n;i++)j.add(encode(Array.get(x,i),depth+1));return j.toString();}
    throw new IllegalArgumentException("Unsupported return type: "+x.getClass().getName());
  }
  static class Parser {
    final String s;int i=0,depth=0;Parser(String s){this.s=s;}
    Object parse(){Object v=value();space();if(i!=s.length())throw new IllegalArgumentException("Trailing JSON input");return v;}
    void space(){while(i<s.length()&&Character.isWhitespace(s.charAt(i)))i++;}
    Object value(){space();if(++depth>64)throw new IllegalArgumentException("JSON nesting too deep");try{
      if(i>=s.length())throw new IllegalArgumentException("Missing JSON value");char c=s.charAt(i);
      if(c=='"')return string();
      if(c=='{'){i++;Map<String,Object>m=new LinkedHashMap<>();space();if(take('}'))return m;do{space();String k=string();space();need(':');m.put(k,value());space();if(take('}'))return m;need(',');}while(true);}
      if(c=='['){i++;List<Object>a=new ArrayList<>();space();if(take(']'))return a;do{a.add(value());space();if(take(']'))return a;need(',');}while(true);}
      if(s.startsWith("true",i)){i+=4;return true;}if(s.startsWith("false",i)){i+=5;return false;}if(s.startsWith("null",i)){i+=4;return null;}
      int start=i;while(i<s.length()&&"-+0123456789.eE".indexOf(s.charAt(i))>=0)i++;
      if(start==i)throw new IllegalArgumentException("Invalid JSON");String n=s.substring(start,i);
      if(n.indexOf('.')>=0||n.indexOf('e')>=0||n.indexOf('E')>=0)return Double.parseDouble(n);return Long.parseLong(n);
    }finally{depth--;}}
    boolean take(char c){if(i<s.length()&&s.charAt(i)==c){i++;return true;}return false;}
    void need(char c){if(!take(c))throw new IllegalArgumentException("Expected "+c);}
    String string(){need('"');StringBuilder b=new StringBuilder();while(i<s.length()){char c=s.charAt(i++);if(c=='"')return b.toString();if(c=='\\'){if(i>=s.length())break;char e=s.charAt(i++);switch(e){case 'n':b.append('\n');break;case 'r':b.append('\r');break;case 't':b.append('\t');break;case 'b':b.append('\b');break;case 'f':b.append('\f');break;case 'u':b.append((char)Integer.parseInt(s.substring(i,i+4),16));i+=4;break;default:b.append(e);}}else b.append(c);}throw new IllegalArgumentException("Unclosed string");}
  }
}
`;
