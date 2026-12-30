/* 그래픽 카드가 할 일 줄이기: 화면에 나오는 색은 그대로 두고, 읽고 칠하는 횟수만 줄인다.
   three.js 의 셰이더 조각을 고치는 일이라 재질을 만들기 전에 불러온다 */
'use strict';
{
  const C = THREE.ShaderChunk, fix = (o, k, a, b) => { if (!o[k].includes(a)) console.warn('three.js 가 바뀌었어요. shade.js 를 확인해 주세요:', k); o[k] = o[k].split(a).join(b); };
  // 휴대폰 그림자: 17번 읽던 곳은 사실 맞붙은 아홉 칸뿐이다. 아홉 칸을 한 번씩 읽고 겹치던 만큼 곱하면 같은 값이 나온다
  { const s = C.shadowmap_pars_fragment, a = s.indexOf('vec2 texelSize'), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'); if (a > 0 && b > a) C.shadowmap_pars_fragment = s.slice(0, a) + `vec2 px = 1. / shadowMapSize, at = shadowCoord.xy * shadowMapSize, c = ( floor( at ) + .5 ) * px; bvec2 lo = lessThan( fract( at ), vec2( .5 ) ); float z = shadowCoord.z;
#define TAP( x, y ) texture2DCompare( shadowMap, c + vec2( x, y ) * px, z )
			float l = TAP( -1., 0. ), r = TAP( 1., 0. ), d = TAP( 0., -1. ), u = TAP( 0., 1. ), ld = TAP( -1., -1. ), rd = TAP( 1., -1. ), lu = TAP( -1., 1. ), ru = TAP( 1., 1. );
			shadow = ( l + r + d + u + ld + rd + lu + ru + TAP( 0., 0. ) * 4. + ( lo.x ? l : r ) * 2. + ( lo.y ? d : u ) * 2. + ( lo.x ? lo.y ? ld : lu : lo.y ? rd : ru ) ) / 17.;
		` + s.slice(b); }
  // 해를 등진 면은 어차피 햇빛이 0이라, 그림자를 읽지 않는다
  fix(THREE.ShaderLib.lambert, 'fragmentShader', 'getShadowMask()', '( dot( reflectedLight.directDiffuse, vec3( 1. ) ) > 0. ? getShadowMask() : 1. )');
  fix(C, 'lights_fragment_begin', 'all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( directional', 'all( bvec3( directLight.visible, receiveShadow, dot( geometry.normal, directLight.direction ) > 0. ) ) ? getShadow( directional');
}
/* 앞에 있는 것부터 칠한다. 뒤에 가려질 곳을 먼저 칠하고 덮어쓰는 일이 줄어든다. 숫자가 작을수록 먼저이고, 비치는 것(유리, 차선)의 차례와는 상관없다 */
const FRONT = { cabin: -4, bus: -3, near: -2, ground: 7, sky: 9 };
