export default function codegenNativeComponent(name: string, options?: any) {
  return options?.interfaceOnly ? {} : function MockComponent(props: any) {
    return props.children || null;
  };
}